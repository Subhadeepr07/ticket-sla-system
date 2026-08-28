import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import axios from "axios";

function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("EMPLOYEE");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (
      !name.trim() ||
      !email.trim() ||
      !password.trim()
    ) {
      setError(
        "Please fill in all required fields."
      );
      return;
    }

    try {
      setLoading(true);

      const response = await api.post(
        "/register",
        {
          name: name.trim(),
          email: email.trim(),
          password,
          role,
        }
      );

      setSuccess(
        response.data.message ||
          "Registration successful. Please sign in."
      );

      setTimeout(() => {
        navigate("/login");
      }, 1000);
    } catch (err) {
      console.error(err);

      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
            "Unable to register."
        );
      } else {
        setError("Unable to register.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">

        <div className="auth-brand">
          <div className="auth-logo">
            R
          </div>

          <div>
            <h1>ResolveDesk</h1>
            <span>SUPPORT WORKSPACE</span>
          </div>
        </div>

        <div className="auth-content">
          <div className="auth-heading">
            <span>GET STARTED</span>

            <h2>Create your workspace account</h2>

            <p>
              Create an account to manage support
              requests and track tickets.
            </p>
          </div>

          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}

          {success && (
            <div className="auth-success">
              {success}
            </div>
          )}

          <form
            className="auth-form"
            onSubmit={handleRegister}
          >
            <div className="auth-form-group">
              <label>Full name</label>

              <input
                type="text"
                placeholder="Enter your name"
                value={name}
                onChange={(e) =>
                  setName(e.target.value)
                }
              />
            </div>

            <div className="auth-form-group">
              <label>Email address</label>

              <input
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
              />
            </div>

            <div className="auth-form-group">
              <label>Password</label>

              <input
                type="password"
                placeholder="Create a password"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
              />
            </div>

            <div className="auth-form-group">
              <label>Workspace role</label>

              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value)
                }
              >
                <option value="EMPLOYEE">
                  Employee
                </option>

                <option value="AGENT">
                  Agent
                </option>
              </select>
            </div>

            <button
              className="auth-submit-button"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Creating account..."
                : "Create account"}
            </button>
          </form>

          <div className="auth-login-text">
            Already have an account?{" "}

            <Link to="/login">
              Sign in
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}

export default Register;