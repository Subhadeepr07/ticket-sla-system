import { Router } from "express";

import {
  createTicketController,
  getAllTicketsController,
  assignTicketController,
  updateTicketStatusController,
  addCommentController,
  getTicketCommentsController,
} from "../controllers/ticketController";

import {
  authenticateToken,
  requireAgent,
  requireAdmin,
} from "../middleware/authMiddleware";

const router = Router();

router.get(
  "/tickets",
  authenticateToken,
  getAllTicketsController
);

router.post(
  "/tickets",
  authenticateToken,
  createTicketController
);

router.patch(
  "/tickets/:id/assign",
  authenticateToken,
  requireAdmin,
  assignTicketController
);

router.patch(
  "/tickets/:id/status",
  authenticateToken,
  requireAgent,
  updateTicketStatusController
);

router.get(
  "/tickets/:id/comments",
  authenticateToken,
  getTicketCommentsController
);

router.post(
  "/tickets/:id/comments",
  authenticateToken,
  addCommentController
);

export default router;