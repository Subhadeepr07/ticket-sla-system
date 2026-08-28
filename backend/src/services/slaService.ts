import { PrismaClient, TicketPriority } from "@prisma/client";
import { DateTime } from "luxon";

const prisma = new PrismaClient();


const isHoliday = async (
  date: DateTime<boolean>
): Promise<boolean> => {
  const holiday = await prisma.holiday.findFirst({
    where: {
      holidayDate: {
        gte: date.startOf("day").toJSDate(),
        lte: date.endOf("day").toJSDate(),
      },
    },
  });

  return !!holiday;
};


export const SLA_TARGETS: Record<
  TicketPriority,
  {
    firstResponseMinutes: number;
    resolutionMinutes: number;
  }
> = {
  URGENT: {
    firstResponseMinutes: 60,
    resolutionMinutes: 240,
  },
  HIGH: {
    firstResponseMinutes: 240,
    resolutionMinutes: 1440,
  },
  MEDIUM: {
    firstResponseMinutes: 480,
    resolutionMinutes: 2880,
  },
  LOW: {
    firstResponseMinutes: 1440,
    resolutionMinutes: 4320,
  },
};

const BUSINESS_START_HOUR = 9;
const BUSINESS_END_HOUR = 18;

const BUSINESS_TIMEZONE =
  process.env.BUSINESS_TIMEZONE || "Asia/Kolkata";

const isWeekend = (date: DateTime): boolean => {
  return date.weekday === 6 || date.weekday === 7;
};

const isBusinessTime = async (
  date: DateTime<boolean>
): Promise<boolean> => {
  if (isWeekend(date)) {
    return false;
  }

  if (await isHoliday(date)) {
    return false;
  }

  const currentMinutes =
    date.hour * 60 + date.minute;

  const startMinutes =
    BUSINESS_START_HOUR * 60;

  const endMinutes =
    BUSINESS_END_HOUR * 60;

  return (
    currentMinutes >= startMinutes &&
    currentMinutes < endMinutes
  );
};

const getNextBusinessStart = async (
  date: DateTime<boolean>
): Promise<DateTime<boolean>> => {
  let current = date.setZone(BUSINESS_TIMEZONE);

  while (true) {
    if (
      !isWeekend(current) &&
      !(await isHoliday(current))
    ) {
      const currentMinutes =
        current.hour * 60 + current.minute;

      const startMinutes =
        BUSINESS_START_HOUR * 60;

      const endMinutes =
        BUSINESS_END_HOUR * 60;

      if (currentMinutes < startMinutes) {
        return current.set({
          hour: BUSINESS_START_HOUR,
          minute: 0,
          second: 0,
          millisecond: 0,
        });
      }

      if (currentMinutes >= endMinutes) {
        current = current
          .plus({ days: 1 })
          .set({
            hour: BUSINESS_START_HOUR,
            minute: 0,
            second: 0,
            millisecond: 0,
          });

        continue;
      }

      return current;
    }

    current = current
      .plus({ days: 1 })
      .set({
        hour: BUSINESS_START_HOUR,
        minute: 0,
        second: 0,
        millisecond: 0,
      });
  }
};

export const addBusinessMinutes = async (
  startDate: Date,
  minutesToAdd: number
): Promise<Date> => {
  let current: DateTime<boolean> = DateTime.fromJSDate(
    startDate,
    {
      zone: BUSINESS_TIMEZONE,
    }
  );

  let remainingMinutes = minutesToAdd;

  if (!(await isBusinessTime(current))) {
    current = await getNextBusinessStart(current);
  }

  while (remainingMinutes > 0) {
    if (!(await isBusinessTime(current))) {
      current = await getNextBusinessStart(current);
    }

    const endOfBusinessDay = current.set({
      hour: BUSINESS_END_HOUR,
      minute: 0,
      second: 0,
      millisecond: 0,
    });

    const availableMinutes = Math.floor(
      endOfBusinessDay
        .diff(current, "minutes")
        .minutes
    );

    if (remainingMinutes <= availableMinutes) {
      current = current.plus({
        minutes: remainingMinutes,
      });

      remainingMinutes = 0;
    } else {
      remainingMinutes -= availableMinutes;

      current = current
        .plus({ days: 1 })
        .set({
          hour: BUSINESS_START_HOUR,
          minute: 0,
          second: 0,
          millisecond: 0,
        });

      current = await getNextBusinessStart(current);
    }
  }

  return current.toJSDate();
};

export const calculateSlaDueDates = async (
  createdAt: Date,
  priority: TicketPriority
): Promise<{
  firstResponseDueAt: Date;
  resolutionDueAt: Date;
}> => {
  const targets = SLA_TARGETS[priority];

  const firstResponseDueAt = await addBusinessMinutes(
    createdAt,
    targets.firstResponseMinutes
  );

  const resolutionDueAt = await addBusinessMinutes(
    createdAt,
    targets.resolutionMinutes
  );

  return {
    firstResponseDueAt,
    resolutionDueAt,
  };
};

export const getBusinessMinutesBetween = async (
  startDate: Date,
  endDate: Date
): Promise<number> => {
  if (endDate <= startDate) {
    return 0;
  }

  let current: DateTime<boolean> = DateTime.fromJSDate(
    startDate,
    {
      zone: BUSINESS_TIMEZONE,
    }
  );

  const end = DateTime.fromJSDate(
    endDate,
    {
      zone: BUSINESS_TIMEZONE,
    }
  );

  let totalMinutes = 0;

  while (current < end) {
    if (await isBusinessTime(current)) {
      totalMinutes += 1;
    }

    current = current.plus({
      minutes: 1,
    });
  }

  return totalMinutes;
};

export type SLAState =
  | "ON_TRACK"
  | "AT_RISK"
  | "BREACHED";

export const calculateSlaState = (
  elapsedBusinessMinutes: number,
  totalAllowedMinutes: number,
  isCompleted: boolean
): SLAState => {
  if (isCompleted) {
    return "ON_TRACK";
  }

  if (
    elapsedBusinessMinutes >=
    totalAllowedMinutes
  ) {
    return "BREACHED";
  }

  const percentageUsed =
    elapsedBusinessMinutes /
    totalAllowedMinutes;

  if (percentageUsed > 0.75) {
    return "AT_RISK";
  }

  return "ON_TRACK";
};

export const getTicketSlaInfo = async (
  createdAt: Date,
  priority: TicketPriority,
  firstResponseAt: Date | null,
  resolvedAt: Date | null
): Promise<{
  firstResponseDueAt: Date;
  resolutionDueAt: Date;
  firstResponseState: SLAState;
  resolutionState: SLAState;
  firstResponseRemainingMinutes: number;
  resolutionRemainingMinutes: number;
}> => {
  const targets = SLA_TARGETS[priority];

  const {
    firstResponseDueAt,
    resolutionDueAt,
  } = await calculateSlaDueDates(
    createdAt,
    priority
  );

  const now = new Date();

  // Freeze first-response clock once response is received
  const firstResponseEnd =
    firstResponseAt || now;

  // Freeze resolution clock once ticket is resolved
  const resolutionEnd =
    resolvedAt || now;

  const firstResponseElapsed =
    await getBusinessMinutesBetween(
      createdAt,
      firstResponseEnd
    );

  const resolutionElapsed =
    await getBusinessMinutesBetween(
      createdAt,
      resolutionEnd
    );

  const firstResponseRemainingMinutes =
    Math.max(
      0,
      targets.firstResponseMinutes -
        firstResponseElapsed
    );

  const resolutionRemainingMinutes =
    Math.max(
      0,
      targets.resolutionMinutes -
        resolutionElapsed
    );

  let firstResponseState: SLAState;

  if (firstResponseAt) {
    if (
      firstResponseElapsed >
      targets.firstResponseMinutes
    ) {
      firstResponseState = "BREACHED";
    } else if (
      firstResponseElapsed /
        targets.firstResponseMinutes >
      0.75
    ) {
      firstResponseState = "AT_RISK";
    } else {
      firstResponseState = "ON_TRACK";
    }
  } else {
    firstResponseState =
      calculateSlaState(
        firstResponseElapsed,
        targets.firstResponseMinutes,
        false
      );
  }

  let resolutionState: SLAState;

  if (resolvedAt) {
    if (
      resolutionElapsed >
      targets.resolutionMinutes
    ) {
      resolutionState = "BREACHED";
    } else if (
      resolutionElapsed /
        targets.resolutionMinutes >
      0.75
    ) {
      resolutionState = "AT_RISK";
    } else {
      resolutionState = "ON_TRACK";
    }
  } else {
    resolutionState =
      calculateSlaState(
        resolutionElapsed,
        targets.resolutionMinutes,
        false
      );
  }

  return {
    firstResponseDueAt,
    resolutionDueAt,
    firstResponseState,
    resolutionState,
    firstResponseRemainingMinutes,
    resolutionRemainingMinutes,
  };
};