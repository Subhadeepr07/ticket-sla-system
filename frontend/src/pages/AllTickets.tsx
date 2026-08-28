import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

type Ticket = {
  id: number;
  title: string;
  priority: string;
  status: string;
  reporter?: {
    name: string;
  };
  sla?: {
    firstResponseRemainingMinutes: number;
    resolutionRemainingMinutes: number;
  };
};

function AllTickets() {
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  useEffect(() => {
    const fetchTickets = async () => {
      try {
        setLoading(true);

        const response = await api.get("/tickets");

        setTickets(response.data.tickets || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchTickets();
  }, []);

  const filteredTickets = tickets.filter((ticket) => {
    const matchesSearch =
      ticket.title
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      String(ticket.id).includes(search);

    const matchesStatus =
      statusFilter === "ALL" ||
      ticket.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="all-tickets-page">
      <div className="all-tickets-container">

        <div className="all-tickets-topbar">
          <button
            className="back-button"
            onClick={() => navigate("/dashboard")}
          >
            ← Back to dashboard
          </button>

          <button
            className="new-ticket-button"
            onClick={() => navigate("/create-ticket")}
          >
            + New ticket
          </button>
        </div>

        <div className="all-tickets-header">
          <span>SUPPORT WORKSPACE</span>

          <h1>All tickets</h1>

          <p>
            Search, filter and track every request in one place.
          </p>
        </div>

        <div className="ticket-controls">
          <input
            type="text"
            placeholder="Search by ticket name or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value)
            }
          >
            <option value="ALL">All statuses</option>
            <option value="OPEN">Open</option>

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
        </div>

        <div className="all-tickets-card">
          {loading ? (
            <div className="tickets-message">
              Loading tickets...
            </div>
          ) : (
            <table className="all-tickets-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Ticket</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Requester</th>
                </tr>
              </thead>

              <tbody>
                {filteredTickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className="ticket-row"
                    onClick={() =>
                      navigate(`/tickets/${ticket.id}`)
                    }
                  >
                    <td>
                      #{String(ticket.id).padStart(3, "0")}
                    </td>

                    <td>
                      <strong>{ticket.title}</strong>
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
                        {ticket.status.replace("_", " ")}
                      </span>
                    </td>

                    <td>
                      {ticket.reporter?.name || "-"}
                    </td>
                  </tr>
                ))}

                {filteredTickets.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      <div className="tickets-message">
                        No tickets found.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

      </div>
    </div>
  );
}

export default AllTickets;