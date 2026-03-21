import { useEffect, useState } from "react";

function AdminTickets() {
  const [tickets, setTickets] = useState([]);
  const [responseInputs, setResponseInputs] = useState({});

  const fetchTickets = async () => {
    try {
      const res = await fetch("http://localhost:8081/api/tickets");
      const data = await res.json();
      setTickets(data);
    } catch (error) {
      console.error("Error fetching tickets:", error);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const updateStatus = async (ticketId, status) => {
    try {
      await fetch(`http://localhost:8081/api/tickets/${ticketId}/status?status=${status}`, {
        method: "PUT",
      });
      fetchTickets();
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  const submitResponse = async (ticketId) => {
    const response = responseInputs[ticketId];
    if (!response) return;

    try {
      await fetch(
        `http://localhost:8081/api/tickets/${ticketId}/response?response=${encodeURIComponent(response)}`,
        { method: "PUT" }
      );
      setResponseInputs((prev) => ({ ...prev, [ticketId]: "" }));
      fetchTickets();
    } catch (error) {
      console.error("Error submitting response:", error);
    }
  };

  return (
    <div>
      <div className="panel-header">
        <h2 className="panel-title">Manage Support Tickets</h2>
      </div>

      <div
        style={{
          background: "#fff",
          borderRadius: "16px",
          padding: "20px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
        }}
      >
        {tickets.length === 0 ? (
          <p>No tickets found.</p>
        ) : (
          tickets.map((ticket) => (
            <div
              key={ticket.ticketId}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: "12px",
                padding: "16px",
                marginBottom: "16px",
              }}
            >
              <h3 style={{ margin: "0 0 8px 0" }}>{ticket.subject}</h3>
              <p style={{ margin: "0 0 8px 0" }}>{ticket.description}</p>
              <p><strong>User ID:</strong> {ticket.userId}</p>
              <p><strong>Category:</strong> {ticket.category || "Not specified"}</p>
              <p><strong>Status:</strong> {ticket.status}</p>

              {ticket.adminResponse && (
                <p><strong>Admin Response:</strong> {ticket.adminResponse}</p>
              )}

              <div style={{ marginTop: "12px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button className="btn btn-outline-dark btn-sm" onClick={() => updateStatus(ticket.ticketId, "OPEN")}>
                  Mark Open
                </button>
                <button className="btn btn-outline-dark btn-sm" onClick={() => updateStatus(ticket.ticketId, "IN_PROGRESS")}>
                  In Progress
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => updateStatus(ticket.ticketId, "RESOLVED")}>
                  Resolve
                </button>
              </div>

              <div style={{ marginTop: "14px" }}>
                <textarea
                  placeholder="Write admin response"
                  value={responseInputs[ticket.ticketId] || ""}
                  onChange={(e) =>
                    setResponseInputs((prev) => ({
                      ...prev,
                      [ticket.ticketId]: e.target.value,
                    }))
                  }
                  rows="3"
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid #d0d5dd",
                    resize: "vertical",
                  }}
                />
                <button
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: "10px" }}
                  onClick={() => submitResponse(ticket.ticketId)}
                >
                  Send Response
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default AdminTickets;