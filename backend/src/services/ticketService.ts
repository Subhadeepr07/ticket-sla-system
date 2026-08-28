import {
  PrismaClient,
  TicketPriority,
  TicketStatus,
} from "@prisma/client";
import { getTicketSlaInfo } from "./slaService";

const prisma = new PrismaClient();

const ticketInclude = {
  reporter: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  },
  assignee: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  },
};

export const createTicket = async (
  reporterId: number,
  title: string,
  description: string,
  priority: TicketPriority
) => {
  return prisma.ticket.create({
    data: {
      title: title.trim(),
      description: description.trim(),
      priority,
      reporterId,
    },
    include: ticketInclude,
  });
};

export const getAllTickets = async (
  userId: number,
  userRole: string
) => {
  let whereClause = {};

  if (userRole === "EMPLOYEE") {
    whereClause = {
      reporterId: userId,
    };
  }

  if (userRole === "AGENT") {
    whereClause = {
      assigneeId: userId,
    };
  }

  const tickets = await prisma.ticket.findMany({
    where: whereClause,
    include: ticketInclude,
    orderBy: {
      createdAt: "desc",
    },
  });

  const ticketsWithSla = await Promise.all(
    tickets.map(async (ticket) => {
      const sla = await getTicketSlaInfo(
        ticket.createdAt,
        ticket.priority,
        ticket.firstResponseAt,
        ticket.resolvedAt
      );

      return {
        ...ticket,
        sla,
      };
    })
  );

  return ticketsWithSla;
};

export const assignTicket = async (
  ticketId: number,
  assigneeId: number
) => {
  const ticket = await prisma.ticket.findUnique({
    where: {
      id: ticketId,
    },
  });

  if (!ticket) {
    throw new Error("TICKET_NOT_FOUND");
  }

  const assignee = await prisma.user.findUnique({
    where: {
      id: assigneeId,
    },
  });

  if (!assignee) {
    throw new Error("USER_NOT_FOUND");
  }

  if (assignee.role !== "AGENT") {
    throw new Error("ASSIGNEE_MUST_BE_AGENT");
  }

  return prisma.ticket.update({
    where: {
      id: ticketId,
    },
    data: {
      assigneeId,
    },
    include: ticketInclude,
  });
};

export const updateTicketStatus = async (
  ticketId: number,
  newStatus: TicketStatus
) => {
  const ticket = await prisma.ticket.findUnique({
    where: {
      id: ticketId,
    },
  });

  if (!ticket) {
    throw new Error("TICKET_NOT_FOUND");
  }

  const validTransitions: Record<
    TicketStatus,
    TicketStatus[]
  > = {
    OPEN: ["IN_PROGRESS"],
    IN_PROGRESS: ["RESOLVED"],
    RESOLVED: ["CLOSED"],
    CLOSED: [],
  };

  if (
    !validTransitions[ticket.status].includes(
      newStatus
    )
  ) {
    throw new Error("INVALID_STATUS_TRANSITION");
  }

  const data: {
    status: TicketStatus;
    resolvedAt?: Date;
  } = {
    status: newStatus,
  };

  if (newStatus === "RESOLVED") {
    data.resolvedAt = new Date();
  }

  return prisma.ticket.update({
    where: {
      id: ticketId,
    },
    data,
    include: ticketInclude,
  });
};

export const getTicketComments = async (
  ticketId: number
) => {
  return prisma.comment.findMany({
    where: {
      ticketId,
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });
};

export const addComment = async (
  ticketId: number,
  authorId: number,
  content: string,
  authorRole: string
) => {
  const ticket = await prisma.ticket.findUnique({
    where: {
      id: ticketId,
    },
  });

  if (!ticket) {
    throw new Error("TICKET_NOT_FOUND");
  }

  if (!content || !content.trim()) {
    throw new Error("INVALID_COMMENT");
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const comment = await tx.comment.create({
        data: {
          content: content.trim(),
          ticketId,
          authorId,
        },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },
        },
      });

      if (
        ["AGENT", "ADMIN"].includes(authorRole) &&
        authorId !== ticket.reporterId &&
        ticket.firstResponseAt === null
      ) {
        await tx.ticket.update({
          where: {
            id: ticketId,
          },
          data: {
            firstResponseAt: new Date(),
          },
        });
      }

      const updatedTicket =
        await tx.ticket.findUnique({
          where: {
            id: ticketId,
          },
          select: {
            id: true,
            firstResponseAt: true,
          },
        });

      return {
        comment,
        firstResponseAt:
          updatedTicket?.firstResponseAt ?? null,
      };
    }
  );

  return result;
};