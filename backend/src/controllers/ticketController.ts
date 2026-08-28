import { Request, Response } from "express";

import {
  createTicket,
  getAllTickets,
  assignTicket,
  updateTicketStatus,
  addComment,
  getTicketComments,
} from "../services/ticketService";

export const createTicketController = async (
  req: Request,
  res: Response
) => {
  try {
    const { title, description, priority } = req.body;

    const user = (req as any).user;
    const reporterId = Number(user.id);

    if (!title || !description || !priority) {
      return res.status(400).json({
        message: "Title, description and priority are required",
      });
    }

    const validPriorities = [
      "LOW",
      "MEDIUM",
      "HIGH",
      "CRITICAL",
    ];

    if (!validPriorities.includes(priority)) {
      return res.status(400).json({
        message: "Invalid ticket priority",
      });
    }

    const ticket = await createTicket(
      reporterId,
      title,
      description,
      priority
    );

    return res.status(201).json({
      message: "Ticket created successfully",
      ticket,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const getAllTicketsController = async (
  req: Request,
  res: Response
) => {
  try {
    const user = (req as any).user;

    const tickets = await getAllTickets(
      Number(user.id),
      user.role
    );

    return res.status(200).json({
      tickets,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const assignTicketController = async (
  req: Request,
  res: Response
) => {
  try {
    const ticketId = Number(req.params.id);
    const { assigneeId } = req.body;

    if (
      !Number.isInteger(ticketId) ||
      ticketId <= 0 ||
      !Number.isInteger(Number(assigneeId)) ||
      Number(assigneeId) <= 0
    ) {
      return res.status(400).json({
        message: "Valid ticket ID and assignee ID are required",
      });
    }

    const ticket = await assignTicket(
      ticketId,
      Number(assigneeId)
    );

    return res.status(200).json({
      message: "Ticket assigned successfully",
      ticket,
    });
  } catch (error) {
    console.error(error);

    if (error instanceof Error) {
      if (error.message === "TICKET_NOT_FOUND") {
        return res.status(404).json({
          message: "Ticket not found",
          code: "TICKET_NOT_FOUND",
        });
      }

      if (error.message === "USER_NOT_FOUND") {
        return res.status(404).json({
          message: "Assignee not found",
          code: "USER_NOT_FOUND",
        });
      }

      if (error.message === "ASSIGNEE_MUST_BE_AGENT") {
        return res.status(400).json({
          message: "Assignee must have AGENT role",
          code: "ASSIGNEE_MUST_BE_AGENT",
        });
      }
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const updateTicketStatusController = async (
  req: Request,
  res: Response
) => {
  try {
    const ticketId = Number(req.params.id);
    const { status } = req.body;

    const validStatuses = [
      "OPEN",
      "IN_PROGRESS",
      "RESOLVED",
      "CLOSED",
    ];

    if (
      !Number.isInteger(ticketId) ||
      ticketId <= 0
    ) {
      return res.status(400).json({
        message: "Valid ticket ID is required",
        code: "VALIDATION_ERROR",
      });
    }

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid ticket status",
        code: "VALIDATION_ERROR",
      });
    }

    const ticket = await updateTicketStatus(
      ticketId,
      status
    );

    return res.status(200).json({
      message: "Ticket status updated successfully",
      ticket,
    });
  } catch (error) {
    console.error(error);

    if (error instanceof Error) {
      if (error.message === "TICKET_NOT_FOUND") {
        return res.status(404).json({
          message: "Ticket not found",
          code: "TICKET_NOT_FOUND",
        });
      }

      if (
        error.message ===
        "INVALID_STATUS_TRANSITION"
      ) {
        return res.status(400).json({
          message: "Invalid status transition",
          code: "INVALID_STATUS_TRANSITION",
        });
      }
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const getTicketCommentsController = async (
  req: Request,
  res: Response
) => {
  try {
    const ticketId = Number(req.params.id);

    if (
      !Number.isInteger(ticketId) ||
      ticketId <= 0
    ) {
      return res.status(400).json({
        message: "Valid ticket ID is required",
      });
    }

    const comments = await getTicketComments(
      ticketId
    );

    return res.status(200).json({
      comments,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const addCommentController = async (
  req: Request,
  res: Response
) => {
  try {
    const ticketId = Number(req.params.id);
    const { content } = req.body;

    const user = (req as any).user;

    const authorId = Number(user.id);
    const authorRole = user.role;

    if (
      !Number.isInteger(ticketId) ||
      ticketId <= 0
    ) {
      return res.status(400).json({
        message: "Valid ticket ID is required",
        code: "VALIDATION_ERROR",
      });
    }

    if (!content || !content.trim()) {
      return res.status(400).json({
        message: "Comment content is required",
        code: "INVALID_COMMENT",
      });
    }

    const result = await addComment(
      ticketId,
      authorId,
      content,
      authorRole
    );

    return res.status(201).json({
      message: "Comment added successfully",
      ...result,
    });
  } catch (error) {
    console.error(error);

    if (error instanceof Error) {
      if (error.message === "TICKET_NOT_FOUND") {
        return res.status(404).json({
          message: "Ticket not found",
          code: "TICKET_NOT_FOUND",
        });
      }

      if (error.message === "INVALID_COMMENT") {
        return res.status(400).json({
          message: "Invalid comment",
          code: "INVALID_COMMENT",
        });
      }
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};