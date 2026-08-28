import {
  TicketPriority,
  TicketStatus,
  UserRole,
} from "@prisma/client";

import {
  addComment,
  assignTicket,
  createTicket,
  getAllTickets,
  updateTicketStatus,
} from "../services/ticketService";

import { getTicketSlaInfo } from "../services/slaService";
import { GraphQLContext } from "./context";

type TicketArgs = {
  status?: TicketStatus;
  priority?: TicketPriority;
  assigneeId?: string;
  slaState?: "ON_TRACK" | "AT_RISK" | "BREACHED";
  take?: number;
  cursor?: string;
};

const requireAuth = (context: GraphQLContext) => {
  if (!context.user) {
    throw new Error("UNAUTHORIZED");
  }

  return context.user;
};

const requireAgentOrAdmin = (
  context: GraphQLContext
) => {
  const user = requireAuth(context);

  if (
    user.role !== "AGENT" &&
    user.role !== "ADMIN"
  ) {
    throw new Error("FORBIDDEN");
  }

  return user;
};

export const resolvers = {
  Query: {
    tickets: async (
      _parent: unknown,
      args: TicketArgs,
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);

      let tickets = await getAllTickets(
        user.id,
        user.role
      );

      if (args.status) {
        tickets = tickets.filter(
          (ticket) =>
            ticket.status === args.status
        );
      }

      if (args.priority) {
        tickets = tickets.filter(
          (ticket) =>
            ticket.priority === args.priority
        );
      }

      if (args.assigneeId) {
        tickets = tickets.filter(
          (ticket) =>
            ticket.assigneeId ===
            Number(args.assigneeId)
        );
      }

      if (args.slaState) {
        tickets = tickets.filter(
          (ticket) =>
            ticket.sla.firstResponseState ===
              args.slaState ||
            ticket.sla.resolutionState ===
              args.slaState
        );
      }

      const take = Math.min(
        args.take ?? 10,
        50
      );

      let startIndex = 0;

      if (args.cursor) {
        const cursorIndex =
          tickets.findIndex(
            (ticket) =>
              ticket.id ===
              Number(args.cursor)
          );

        if (cursorIndex !== -1) {
          startIndex = cursorIndex + 1;
        }
      }

      const selectedTickets = tickets.slice(
        startIndex,
        startIndex + take
      );

      const lastTicket =
        selectedTickets[
          selectedTickets.length - 1
        ];

      return {
        edges: selectedTickets.map(
          (ticket) => ({
            cursor: String(ticket.id),
            node: ticket,
          })
        ),

        pageInfo: {
          hasNextPage:
            startIndex + take < tickets.length,

          endCursor: lastTicket
            ? String(lastTicket.id)
            : null,
        },
      };
    },

    ticket: async (
      _parent: unknown,
      args: { id: string },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);

      const ticket =
        await context.prisma.ticket.findUnique({
          where: {
            id: Number(args.id),
          },

          include: {
            reporter: true,
            assignee: true,

            comments: {
              include: {
                author: true,
              },

              orderBy: {
                createdAt: "asc",
              },
            },
          },
        });

      if (!ticket) {
        return null;
      }

      /*
        Important role-based access check.
        EMPLOYEE can only see own tickets.
        AGENT can only see assigned tickets.
        ADMIN can see everything.
      */
      if (
        user.role === "EMPLOYEE" &&
        ticket.reporterId !== user.id
      ) {
        throw new Error("FORBIDDEN");
      }

      if (
        user.role === "AGENT" &&
        ticket.assigneeId !== user.id
      ) {
        throw new Error("FORBIDDEN");
      }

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
    },

    dashboard: async (
      _parent: unknown,
      _args: Record<string, never>,
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);

      const tickets = await getAllTickets(
        user.id,
        user.role
      );

      return {
        totalTickets: tickets.length,

        openTickets: tickets.filter(
          (ticket) =>
            ticket.status === "OPEN"
        ).length,

        inProgressTickets: tickets.filter(
          (ticket) =>
            ticket.status === "IN_PROGRESS"
        ).length,

        resolvedTickets: tickets.filter(
          (ticket) =>
            ticket.status === "RESOLVED"
        ).length,

        closedTickets: tickets.filter(
          (ticket) =>
            ticket.status === "CLOSED"
        ).length,

        breachedTickets: tickets.filter(
          (ticket) =>
            ticket.sla.firstResponseState ===
              "BREACHED" ||
            ticket.sla.resolutionState ===
              "BREACHED"
        ).length,

        atRiskTickets: tickets.filter(
          (ticket) =>
            ticket.sla.firstResponseState ===
              "AT_RISK" ||
            ticket.sla.resolutionState ===
              "AT_RISK"
        ).length,
      };
    },

    users: async (
      _parent: unknown,
      args: {
        role?: UserRole;
      },
      context: GraphQLContext
    ) => {
      requireAuth(context);

      const users =
        await context.prisma.user.findMany({
          where: args.role
            ? {
                role: args.role,
              }
            : undefined,

          orderBy: {
            createdAt: "desc",
          },
        });

      return users;
    },

    holidays: async (
      _parent: unknown,
      _args: Record<string, never>,
      context: GraphQLContext
    ) => {
      requireAuth(context);

      return context.prisma.holiday.findMany({
        orderBy: {
          holidayDate: "asc",
        },
      });
    },
  },

  Mutation: {
    createTicket: async (
      _parent: unknown,
      args: {
        title: string;
        description: string;
        priority: TicketPriority;
      },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);

      const ticket = await createTicket(
        user.id,
        args.title,
        args.description,
        args.priority
      );

      const sla = await getTicketSlaInfo(
        ticket.createdAt,
        ticket.priority,
        ticket.firstResponseAt,
        ticket.resolvedAt
      );

      return {
        ...ticket,
        sla,
        comments: [],
      };
    },

    assignTicket: async (
      _parent: unknown,
      args: {
        ticketId: string;
        assigneeId: string;
      },
      context: GraphQLContext
    ) => {
      requireAgentOrAdmin(context);

      const ticket = await assignTicket(
        Number(args.ticketId),
        Number(args.assigneeId)
      );

      const sla = await getTicketSlaInfo(
        ticket.createdAt,
        ticket.priority,
        ticket.firstResponseAt,
        ticket.resolvedAt
      );

      return {
        ...ticket,
        sla,
        comments: [],
      };
    },

    changeTicketStatus: async (
      _parent: unknown,
      args: {
        ticketId: string;
        status: TicketStatus;
      },
      context: GraphQLContext
    ) => {
      requireAgentOrAdmin(context);

      const ticket =
        await updateTicketStatus(
          Number(args.ticketId),
          args.status
        );

      const sla = await getTicketSlaInfo(
        ticket.createdAt,
        ticket.priority,
        ticket.firstResponseAt,
        ticket.resolvedAt
      );

      return {
        ...ticket,
        sla,
        comments: [],
      };
    },

    addComment: async (
      _parent: unknown,
      args: {
        ticketId: string;
        content: string;
      },
      context: GraphQLContext
    ) => {
      const user = requireAuth(context);

      const result = await addComment(
        Number(args.ticketId),
        user.id,
        args.content,
        user.role
      );

      return result.comment;
    },

    resolveTicket: async (
      _parent: unknown,
      args: {
        ticketId: string;
      },
      context: GraphQLContext
    ) => {
      requireAgentOrAdmin(context);

      const ticket =
        await updateTicketStatus(
          Number(args.ticketId),
          "RESOLVED"
        );

      const sla = await getTicketSlaInfo(
        ticket.createdAt,
        ticket.priority,
        ticket.firstResponseAt,
        ticket.resolvedAt
      );

      return {
        ...ticket,
        sla,
        comments: [],
      };
    },
  },

  Ticket: {
    comments: async (
      parent: { id: number },
      _args: Record<string, never>,
      context: GraphQLContext
    ) => {
      return context.prisma.comment.findMany({
        where: {
          ticketId: parent.id,
        },

        include: {
          author: true,
        },

        orderBy: {
          createdAt: "asc",
        },
      });
    },
  },
};