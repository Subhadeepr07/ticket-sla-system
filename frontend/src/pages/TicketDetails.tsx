import {
  useEffect,
  useState,
  type FormEvent,
} from "react";
import {
  useNavigate,
  useParams,
} from "react-router-dom";
import axios from "axios";
import api from "../api/axios";

type Ticket = {
  id: number;
  title: string;
  description: string;
  priority: string;
  status: string;
  reporter?: {
    name: string;
    email: string;
  };
  assignee?: {
    id: number;
    name: string;
    email?: string;
  } | null;
  sla?: {
    firstResponseState: string;
    resolutionState: string;
    firstResponseRemainingMinutes: number;
    resolutionRemainingMinutes: number;
  };
};

type Comment = {
  id: number;
  content: string;
  createdAt: string;
  author?: {
    id: number;
    name: string;
    email?: string;
    role?: string;
  };
};

function formatRemaining(minutes?: number) {
  if (minutes === undefined || minutes === null) {
    return "-";
  }

  if (minutes <= 0) {
    return "Breached";
  }

  if (minutes < 60) {
    return `${minutes} minutes remaining`;
  }

  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  if (hours < 24) {
    return mins > 0
      ? `${hours}h ${mins}m remaining`
      : `${hours}h remaining`;
  }

  const days = Math.floor(hours / 24);

  return `${days}d remaining`;
}

function formatCommentDate(date: string) {
  return new Date(date).toLocaleString();
}

function TicketDetails() {
  const navigate = useNavigate();
  const { id } = useParams();

  const storedUser = localStorage.getItem("user");

  const currentUser = storedUser
    ? JSON.parse(storedUser)
    : null;

  const isAgent =
    currentUser?.role === "AGENT" ||
    currentUser?.role === "ADMIN";

  const isAdmin =
    currentUser?.role === "ADMIN";

  const [ticket, setTicket] =
    useState<Ticket | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [updating, setUpdating] =
    useState(false);

  const [updateError, setUpdateError] =
    useState("");

  const [assigning, setAssigning] =
    useState(false);

  const [assignError, setAssignError] =
    useState("");

  const [comments, setComments] =
    useState<Comment[]>([]);

  const [commentsLoading, setCommentsLoading] =
    useState(true);

  const [commentError, setCommentError] =
    useState("");

  const [commentText, setCommentText] =
    useState("");

  const [submittingComment, setSubmittingComment] =
    useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setCommentsLoading(true);
        setError("");
        setCommentError("");

        const [
          ticketResponse,
          commentsResponse,
        ] = await Promise.all([
          api.get("/tickets"),
          api.get(`/tickets/${id}/comments`),
        ]);

        const tickets =
          ticketResponse.data.tickets || [];

        const foundTicket = tickets.find(
          (item: Ticket) =>
            String(item.id) === id
        );

        if (!foundTicket) {
          setError("Ticket not found.");
        } else {
          setTicket(foundTicket);
        }

        setComments(
          commentsResponse.data.comments || []
        );
      } catch (err) {
        console.error(err);
        setError("Unable to load ticket.");
      } finally {
        setLoading(false);
        setCommentsLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleStatusChange = async (
    newStatus: string
  ) => {
    if (!ticket) return;

    try {
      setUpdating(true);
      setUpdateError("");

      const response = await api.patch(
        `/tickets/${ticket.id}/status`,
        {
          status: newStatus,
        }
      );

      setTicket(response.data.ticket);
    } catch (err) {
      console.error(err);

      if (axios.isAxiosError(err)) {
        setUpdateError(
          err.response?.data?.message ||
            "Unable to update ticket status."
        );
      } else {
        setUpdateError(
          "Unable to update ticket status."
        );
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleAssignAgent = async () => {
    if (!ticket) return;

    try {
      setAssigning(true);
      setAssignError("");

      const response = await api.patch(
        `/tickets/${ticket.id}/assign`,
        {
          assigneeId: 3,
        }
      );

      setTicket(response.data.ticket);
    } catch (err) {
      console.error(err);

      if (axios.isAxiosError(err)) {
        setAssignError(
          err.response?.data?.message ||
            "Unable to assign ticket."
        );
      } else {
        setAssignError(
          "Unable to assign ticket."
        );
      }
    } finally {
      setAssigning(false);
    }
  };

  const handleAddComment = async (
    e: FormEvent
  ) => {
    e.preventDefault();

    if (!ticket || !commentText.trim()) {
      return;
    }

    try {
      setSubmittingComment(true);
      setCommentError("");

      const response = await api.post(
        `/tickets/${ticket.id}/comments`,
        {
          content: commentText.trim(),
        }
      );

      setComments((previousComments) => [
        ...previousComments,
        response.data.comment,
      ]);

      setCommentText("");
    } catch (err) {
      console.error(err);

      if (axios.isAxiosError(err)) {
        setCommentError(
          err.response?.data?.message ||
            "Unable to add comment."
        );
      } else {
        setCommentError(
          "Unable to add comment."
        );
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  if (loading) {
    return (
      <div className="ticket-details-page">
        <div className="ticket-details-container">
          Loading ticket...
        </div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="ticket-details-page">
        <div className="ticket-details-container">
          <button
            className="back-button"
            onClick={() =>
              navigate("/tickets")
            }
          >
            ← Back to tickets
          </button>

          <div className="ticket-details-error">
            {error || "Ticket not found."}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ticket-details-page">
      <div className="ticket-details-container">

        <button
          className="back-button"
          onClick={() =>
            navigate("/tickets")
          }
        >
          ← Back to tickets
        </button>

        <div className="ticket-details-header">
          <div>
            <span className="ticket-number">
              TICKET #
              {String(ticket.id).padStart(
                3,
                "0"
              )}
            </span>

            <h1>{ticket.title}</h1>

            <p>
              Submitted by{" "}
              {ticket.reporter?.name ||
                "Unknown user"}
            </p>
          </div>

          <span
            className={`priority ${ticket.priority.toLowerCase()}`}
          >
            {ticket.priority}
          </span>
        </div>

        <div className="ticket-details-grid">

          <section className="details-card main-details-card">
            <h2>Description</h2>

            <p className="ticket-description">
              {ticket.description}
            </p>

            <div className="ticket-meta-row">

              <div>
                <span>Status</span>

                {isAgent ? (
                  <select
                    className="status-select"
                    value={ticket.status}
                    disabled={updating}
                    onChange={(e) =>
                      handleStatusChange(
                        e.target.value
                      )
                    }
                  >
                    <option value="OPEN">
                      Open
                    </option>

                    <option value="IN_PROGRESS">
                      In Progress
                    </option>

                    <option value="RESOLVED">
                      Resolved
                    </option>

                    <option value="CLOSED">
                      Closed
                    </option>
                  </select>
                ) : (
                  <strong>
                    {ticket.status.replace(
                      "_",
                      " "
                    )}
                  </strong>
                )}

                {updating && (
                  <small className="status-updating">
                    Updating...
                  </small>
                )}

                {updateError && (
                  <small className="status-update-error">
                    {updateError}
                  </small>
                )}
              </div>

              <div>
                <span>Assignee</span>

                <strong>
                  {ticket.assignee?.name ||
                    "Unassigned"}
                </strong>

                {isAdmin &&
                  !ticket.assignee && (
                    <button
                      className="assign-agent-button"
                      onClick={
                        handleAssignAgent
                      }
                      disabled={assigning}
                    >
                      {assigning
                        ? "Assigning..."
                        : "Assign to Agent"}
                    </button>
                  )}

                {assignError && (
                  <small className="status-update-error">
                    {assignError}
                  </small>
                )}
              </div>

              <div>
                <span>Requester</span>

                <strong>
                  {ticket.reporter?.name || "-"}
                </strong>
              </div>

            </div>
          </section>

          <aside className="details-card sla-details-card">

            <div className="sla-heading">
              <div>
                <span>SLA MONITORING</span>
                <h2>Time remaining</h2>
              </div>
            </div>

            <div className="sla-item">
              <span>First response</span>

              <strong>
                {formatRemaining(
                  ticket.sla
                    ?.firstResponseRemainingMinutes
                )}
              </strong>

              <small>
                {ticket.sla?.firstResponseState ||
                  "N/A"}
              </small>
            </div>

            <div className="sla-item">
              <span>Resolution</span>

              <strong>
                {formatRemaining(
                  ticket.sla
                    ?.resolutionRemainingMinutes
                )}
              </strong>

              <small>
                {ticket.sla?.resolutionState ||
                  "N/A"}
              </small>
            </div>

          </aside>

        </div>

        <section className="details-card comments-section">
          <h2>Comments</h2>

          <form
            className="comment-form"
            onSubmit={handleAddComment}
          >
            <textarea
              placeholder="Write a comment..."
              value={commentText}
              onChange={(e) =>
                setCommentText(
                  e.target.value
                )
              }
              rows={4}
            />

            <button
              type="submit"
              disabled={
                submittingComment ||
                !commentText.trim()
              }
            >
              {submittingComment
                ? "Adding..."
                : "Add Comment"}
            </button>
          </form>

          {commentError && (
            <p className="comment-error">
              {commentError}
            </p>
          )}

          <div className="comments-list">

            {commentsLoading && (
              <p>Loading comments...</p>
            )}

            {!commentsLoading &&
              comments.length === 0 && (
                <p className="no-comments">
                  No comments yet.
                </p>
              )}

            {comments.map((comment) => (
              <div
                className="comment-item"
                key={comment.id}
              >
                <div className="comment-header">
                  <strong>
                    {comment.author?.name ||
                      "Unknown user"}
                  </strong>

                  <span>
                    {formatCommentDate(
                      comment.createdAt
                    )}
                  </span>
                </div>

                <p>
                  {comment.content}
                </p>
              </div>
            ))}

          </div>
        </section>

      </div>
    </div>
  );
}

export default TicketDetails;