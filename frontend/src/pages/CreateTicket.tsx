import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

function CreateTicket() {
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !description.trim()) {
      setError("Please fill in all required fields.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      await api.post("/tickets", {
        title: title.trim(),
        description: description.trim(),
        priority,
      });

      navigate("/dashboard");
    } catch (err) {
      console.error(err);

      setError("Unable to create ticket.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-ticket-page">
      <div className="create-ticket-container">
        <button
          className="back-button"
          onClick={() => navigate("/dashboard")}
        >
          ← Back to dashboard
        </button>

        <div className="create-ticket-header">
          <span>NEW SUPPORT REQUEST</span>

          <h1>Create a new ticket</h1>

          <p>
            Give us the details and we'll get your request
            into the right queue.
          </p>
        </div>

        {error && (
          <div className="form-error">
            {error}
          </div>
        )}

        <form
          className="ticket-form"
          onSubmit={handleSubmit}
        >
          <div className="form-group">
            <label>Ticket title</label>

            <input
              type="text"
              placeholder="Briefly describe the issue"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Describe the issue</label>

            <textarea
              placeholder="Tell us what happened, when it started, and any useful details..."
              value={description}
              onChange={(e) =>
                setDescription(e.target.value)
              }
              rows={6}
            />
          </div>

          <div className="form-group">
            <label>Priority</label>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="cancel-button"
              onClick={() => navigate("/dashboard")}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="submit-ticket-button"
              disabled={loading}
            >
              {loading
                ? "Creating..."
                : "Create ticket"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateTicket;