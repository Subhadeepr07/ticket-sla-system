import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

type Ticket = {
  id: number;
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  reporter?: {
    id: number;
    name: string;
    email: string;
  };
  assignee?: {
    id: number;
    name: string;
    email: string;
  } | null;
  sla?: {
    firstResponseState: string;
    resolutionState: string;
    firstResponseRemainingMinutes: number;
    resolutionRemainingMinutes: number;
  };
};

function formatRemaining(minutes: number | undefined) {
  if (minutes === undefined || minutes === null) {
    return "-";
  }

  if (minutes <= 0) {
    return "Breached";
  }

  if (minutes < 60) {
    return `${minutes}m remaining`;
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

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map(
      (word) => word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(" ");
}

function Dashboard() {
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const user = JSON.parse(
    localStorage.getItem("user") || "{}"
  );

  useEffect(() => {
    const fetchTickets = async () => {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("token");

const response = await axios.get(
  "http://localhost:5000/tickets",
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);

        console.log("TICKETS RESPONSE:", response.data);

        setTickets(
          Array.isArray(response.data)
            ? response.data
            : response.data.tickets || []
        );
      } catch (err) {
        console.error("TICKETS ERROR:", err);
        setError("Unable to load tickets.");
      } finally {
        setLoading(false);
      }
    };

    fetchTickets();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const openTickets = tickets.filter(
    (ticket) =>
      ticket.status === "OPEN" ||
      ticket.status === "IN_PROGRESS"
  );

  const needsAttention = tickets.filter(
    (ticket) =>
      ticket.sla?.firstResponseState === "AT_RISK" ||
      ticket.sla?.firstResponseState === "BREACHED" ||
      ticket.sla?.resolutionState === "AT_RISK" ||
      ticket.sla?.resolutionState === "BREACHED"
  );

  const resolvedTickets = tickets.filter(
    (ticket) =>
      ticket.status === "RESOLVED" ||
      ticket.status === "CLOSED"
  );

  const onTrackTickets = tickets.filter(
    (ticket) =>
      ticket.sla?.firstResponseState === "ON_TRACK" &&
      ticket.sla?.resolutionState === "ON_TRACK"
  );

  const slaPerformance =
    tickets.length > 0
      ? Math.round(
          (onTrackTickets.length / tickets.length) * 100
        )
      : 0;

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div>
          <div className="sidebar-logo">
            <div className="logo-mark">R</div>

            <div>
              <h2>ResolveDesk</h2>
              <span>Support workspace</span>
            </div>
          </div>

          <nav className="sidebar-nav">
            <button className="nav-item active">
              <span>▦</span>
              Overview
            </button>

           <button
  className="nav-item"
  onClick={() => navigate("/tickets")}
>
  <span>◫</span>
  All tickets
</button>

            <button className="nav-item">
              <span>◷</span>
              SLA monitoring
            </button>
          </nav>
        </div>

        <div className="sidebar-user">
          <div className="user-avatar">
            {user.name?.charAt(0) || "U"}
          </div>

          <div className="user-details">
            <strong>{user.name || "User"}</strong>
            <span>{user.role || "EMPLOYEE"}</span>
          </div>

          <button
            className="logout-button"
            onClick={handleLogout}
          >
            ↪
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <span className="page-eyebrow">
              SUPPORT OVERVIEW
            </span>

            <h1>
              Good afternoon,{" "}
              {user.name?.split(" ")[0] || "there"}.
            </h1>

            <p>
              Here's what's happening across your support
              workspace today.
            </p>
          </div>

          <button
  className="new-ticket-button"
  onClick={() => navigate("/create-ticket")}
>
  + New ticket
</button>
        </header>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <span>Open tickets</span>
              <span className="stat-icon">◫</span>
            </div>

            <strong>{openTickets.length}</strong>

            <p>Across all priority levels</p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Needs attention</span>
              <span className="stat-icon warning">!</span>
            </div>

            <strong>{needsAttention.length}</strong>

            <p>Approaching SLA deadline</p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Resolved</span>
              <span className="stat-icon success">✓</span>
            </div>

            <strong>{resolvedTickets.length}</strong>

            <p>Successfully closed tickets</p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>SLA performance</span>
              <span className="stat-icon">↗</span>
            </div>

            <strong>{slaPerformance}%</strong>

            <p>Tickets currently on track</p>
          </div>
        </section>

        <section className="ticket-section">
          <div className="section-header">
            <div>
              <h2>Recent tickets</h2>
              <p>
                Latest activity from your support queue.
              </p>
            </div>

            <button className="view-all-button">
              View all →
            </button>
          </div>

          <div className="ticket-table-wrapper">
            {loading ? (
              <div
                style={{
                  padding: "40px",
                  textAlign: "center",
                }}
              >
                Loading tickets...
              </div>
            ) : error ? (
              <div
                style={{
                  padding: "40px",
                  textAlign: "center",
                }}
              >
                {error}
              </div>
            ) : (
              <table className="ticket-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Requester</th>
                    <th>First response</th>
                    <th>Resolution</th>
                  </tr>
                </thead>

                <tbody>
                  {tickets.slice(0, 5).map((ticket) => (
                    <tr key={ticket.id}>
                      <td>
                        <div className="ticket-name">
                          <span>
                            #{String(ticket.id).padStart(3, "0")}
                          </span>

                          <strong>{ticket.title}</strong>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`priority ${ticket.priority.toLowerCase()}`}
                        >
                          {ticket.priority}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`status ${ticket.status
                            .toLowerCase()
                            .replace("_", "-")}`}
                        >
                          {formatStatus(ticket.status)}
                        </span>
                      </td>

                      <td>
                        {ticket.reporter?.name || "-"}
                      </td>

                      <td>
                        {ticket.status === "RESOLVED" ||
                        ticket.status === "CLOSED"
                          ? "Completed"
                          : formatRemaining(
                              ticket.sla
                                ?.firstResponseRemainingMinutes
                            )}
                      </td>

                      <td>
                        {ticket.status === "RESOLVED" ||
                        ticket.status === "CLOSED"
                          ? "Completed"
                          : formatRemaining(
                              ticket.sla
                                ?.resolutionRemainingMinutes
                            )}
                      </td>
                    </tr>
                  ))}

                  {tickets.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          textAlign: "center",
                          padding: "30px",
                        }}
                      >
                        No tickets found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default Dashboard;