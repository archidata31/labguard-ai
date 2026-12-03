
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  FlaskConical,
  Monitor,
  TestTube,
  ClipboardList,
  History,
  Wallet,
  Settings as SettingsIcon,
  Search,
  Bell,
  ChevronDown,
  ShieldCheck,
  AlertTriangle,
  Layers,
  TrendingUp,
  ArrowRight,
  Activity,
  Save,
  RefreshCw,
  Database,
  Cpu,
  Gauge,
  User,
  CheckCircle,
  LogOut,
  LockKeyhole,
  Mail,
  Plus,
  X,
} from "lucide-react";

import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const TOKEN_KEY = "labguard_token";

const navigation = [
  ["Dashboard", LayoutDashboard],
  ["Laboratories", FlaskConical],
  ["Equipment", Monitor],
  ["Chemicals", TestTube],
  ["AI Inspection", ClipboardList],
  ["Inspection History", History],
  ["AI Usage & Budget", Wallet],
  ["Settings", SettingsIcon],
];

// AUTHENTICATED API REQUEST
async function authenticatedFetch(path, options = {}, token) {
  const activeToken =
    token || sessionStorage.getItem(TOKEN_KEY);

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: activeToken
        ? `Bearer ${activeToken}`
        : "",
    },
  });

  if (response.status === 401) {
    sessionStorage.removeItem(TOKEN_KEY);
    window.dispatchEvent(
      new Event("labguard-session-expired")
    );
  }

  return response;
}

function App() {
  const [active, setActive] = useState("Dashboard");

  // AUTHENTICATION STATES
  const [accessToken, setAccessToken] = useState(
    () => sessionStorage.getItem(TOKEN_KEY) || ""
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // DASHBOARD DATA
  const [laboratories, setLaboratories] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [chemicals, setChemicals] = useState([]);
  const [inspections, setInspections] = useState([]);

  const [labLoading, setLabLoading] = useState(true);
  const [labError, setLabError] = useState("");

  const [equipmentLoading, setEquipmentLoading] = useState(true);
  const [equipmentError, setEquipmentError] = useState("");

  const [chemicalLoading, setChemicalLoading] = useState(true);
  const [chemicalError, setChemicalError] = useState("");

  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");

  // RESOURCE CREATE FORMS
  const [resourceModal, setResourceModal] = useState("");
  const [resourceSaving, setResourceSaving] = useState(false);
  const [resourceError, setResourceError] = useState("");
  const [resourceSuccess, setResourceSuccess] = useState("");

  // AI INSPECTION STATES
  const [inspectionType, setInspectionType] = useState(
    () =>
      localStorage.getItem("labguard_default_inspection") ||
      "Safety Inspection"
  );

  const [inspectionDescription, setInspectionDescription] =
    useState("");

  const [selectedLab, setSelectedLab] = useState("");
  const [inspectionLoading, setInspectionLoading] = useState(false);
  const [inspectionError, setInspectionError] = useState("");
  const [inspectionResult, setInspectionResult] = useState(null);

  // AI MODEL SELECTION, PROMPT, PROVIDER AUDIT AND BUDGET
  const [selectedModels, setSelectedModels] = useState(["Gemini", "Groq"]);
  const [customPrompt, setCustomPrompt] = useState("");
  const [aiUsageRecords, setAiUsageRecords] = useState([]);
  const [aiBudget, setAiBudget] = useState(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState("");

  // SETTINGS STATES
  const [adminName, setAdminName] = useState(
    () => localStorage.getItem("labguard_admin_name") || "Admin"
  );

  const [defaultInspection, setDefaultInspection] = useState(
    () =>
      localStorage.getItem("labguard_default_inspection") ||
      "Safety Inspection"
  );

  const [settingsMessage, setSettingsMessage] = useState("");
  const [apiStatus, setApiStatus] = useState("Not checked");
  const [apiChecking, setApiChecking] = useState(false);

  // VERIFY EXISTING LOGIN SESSION
  useEffect(() => {
    let cancelled = false;

    const verifySession = async () => {
      const savedToken = sessionStorage.getItem(TOKEN_KEY);

      if (!savedToken) {
        if (!cancelled) setAuthLoading(false);
        return;
      }

      try {
        const response = await authenticatedFetch(
          "/auth/me",
          {},
          savedToken
        );

        if (!response.ok) {
          throw new Error("Your login session has expired.");
        }

        const user = await response.json();

        if (!cancelled) {
          setAccessToken(savedToken);
          setCurrentUser(user);
          setAdminName(user.full_name || "Admin");
        }
      } catch (error) {
        sessionStorage.removeItem(TOKEN_KEY);

        if (!cancelled) {
          setAccessToken("");
          setCurrentUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    };

    verifySession();

    return () => {
      cancelled = true;
    };
  }, []);

  // HANDLE EXPIRED OR REVOKED SESSIONS
  useEffect(() => {
    const handleSessionExpired = () => {
      sessionStorage.removeItem(TOKEN_KEY);
      setAccessToken("");
      setCurrentUser(null);
      setLoginPassword("");
      setLoginError("Your session expired. Please log in again.");
    };

    window.addEventListener(
      "labguard-session-expired",
      handleSessionExpired
    );

    return () => {
      window.removeEventListener(
        "labguard-session-expired",
        handleSessionExpired
      );
    };
  }, []);

  // LOGIN
  const handleLogin = async (event) => {
    event.preventDefault();

    setLoginError("");
    setLoginLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Incorrect email or password."
        );
      }

      sessionStorage.setItem(TOKEN_KEY, data.access_token);

      setAccessToken(data.access_token);
      setCurrentUser(data.user);
      setAdminName(data.user.full_name || "Admin");

      setLoginPassword("");
      setActive("Dashboard");

      // Reset dashboard loading states for a fresh login
      setLabLoading(true);
      setEquipmentLoading(true);
      setChemicalLoading(true);
      setHistoryLoading(true);

      setLabError("");
      setEquipmentError("");
      setChemicalError("");
      setHistoryError("");

    } catch (error) {
      setLoginError(
        error.message || "Unable to connect to the backend."
      );
    } finally {
      setLoginLoading(false);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    try {
      if (accessToken) {
        await authenticatedFetch(
          "/auth/logout",
          { method: "POST" },
          accessToken
        );
      }
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      sessionStorage.removeItem(TOKEN_KEY);

      setAccessToken("");
      setCurrentUser(null);
      setLoginPassword("");
      setLoginError("");
      setActive("Dashboard");
    }
  };

  // FETCH LABORATORIES
  useEffect(() => {
    if (!currentUser) return;

    authenticatedFetch("/laboratories/", {}, accessToken)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to fetch laboratories");
        }
        return response.json();
      })
      .then(setLaboratories)
      .catch((error) => {
        console.error("Laboratory API error:", error);
        setLabError("Unable to load laboratories.");
      })
      .finally(() => setLabLoading(false));
  }, [currentUser, accessToken]);

  // FETCH EQUIPMENT
  useEffect(() => {
    if (!currentUser) return;

    authenticatedFetch("/equipment/", {}, accessToken)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to fetch equipment");
        }
        return response.json();
      })
      .then(setEquipment)
      .catch((error) => {
        console.error("Equipment API error:", error);
        setEquipmentError("Unable to load equipment.");
      })
      .finally(() => setEquipmentLoading(false));
  }, [currentUser, accessToken]);

  // FETCH CHEMICALS
  useEffect(() => {
    if (!currentUser) return;

    authenticatedFetch("/chemicals/", {}, accessToken)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to fetch chemicals");
        }
        return response.json();
      })
      .then(setChemicals)
      .catch((error) => {
        console.error("Chemical API error:", error);
        setChemicalError("Unable to load chemicals.");
      })
      .finally(() => setChemicalLoading(false));
  }, [currentUser, accessToken]);

  // FETCH INSPECTION HISTORY
  useEffect(() => {
    if (!currentUser) return;

    authenticatedFetch("/inspections/", {}, accessToken)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to fetch inspections");
        }
        return response.json();
      })
      .then(setInspections)
      .catch((error) => {
        console.error("Inspection history error:", error);
        setHistoryError("Unable to load inspection history.");
      })
      .finally(() => setHistoryLoading(false));
  }, [currentUser, accessToken]);

  // FETCH PROVIDER-LEVEL AI USAGE AND CURRENT BUDGET
  const refreshAiUsage = async () => {
    if (!accessToken) return;
    setUsageLoading(true);
    setUsageError("");
    try {
      const [usageResponse, budgetResponse] = await Promise.all([
        authenticatedFetch("/inspections/usage", {}, accessToken),
        authenticatedFetch("/inspections/budget", {}, accessToken),
      ]);
      if (!usageResponse.ok || !budgetResponse.ok) {
        throw new Error("Unable to load AI usage and budget. Check the backend endpoints.");
      }
      const usageData = await usageResponse.json();
      const budgetData = await budgetResponse.json();
      setAiUsageRecords(Array.isArray(usageData.records) ? usageData.records : []);
      setAiBudget(budgetData || usageData.budget || null);
    } catch (error) {
      console.error("AI usage fetch error:", error);
      setUsageError(error.message || "Unable to load AI usage data.");
    } finally {
      setUsageLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser && accessToken) refreshAiUsage();
  }, [currentUser, accessToken]);

  // CREATE LABORATORY, EQUIPMENT OR CHEMICAL
  const handleResourceCreate = async (event) => {
    event.preventDefault();
    if (!resourceModal) return;

    const form = new FormData(event.currentTarget);
    const value = (key) => String(form.get(key) || "").trim();
    let endpoint = "";
    let payload = {};

    if (resourceModal === "Laboratory") {
      endpoint = "/laboratories/";
      payload = {
        name: value("name"),
        lab_type: value("lab_type"),
        location: value("location") || null,
        description: value("description") || null,
      };
    } else if (resourceModal === "Equipment") {
      endpoint = "/equipment/";
      payload = {
        name: value("name"),
        category: value("category") || null,
        serial_number: value("serial_number") || null,
        status: value("status"),
        description: value("description") || null,
        laboratory_id: Number(value("laboratory_id")),
      };
    } else if (resourceModal === "Chemical") {
      endpoint = "/chemicals/";
      payload = {
        name: value("name"),
        category: value("category") || null,
        quantity: Number(value("quantity")),
        unit: value("unit"),
        storage_location: value("storage_location") || null,
        hazard_level: value("hazard_level"),
        expiry_date: value("expiry_date") || null,
        description: value("description") || null,
        laboratory_id: Number(value("laboratory_id")),
      };
    }

    setResourceSaving(true);
    setResourceError("");
    setResourceSuccess("");

    try {
      const response = await authenticatedFetch(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        },
        accessToken
      );
      const data = await response.json();

      if (!response.ok) {
        const message = Array.isArray(data.detail)
          ? data.detail.map((item) => item.msg).join(", ")
          : data.detail || `Unable to create ${resourceModal.toLowerCase()}.`;
        throw new Error(message);
      }

      if (resourceModal === "Laboratory") setLaboratories((items) => [...items, data]);
      if (resourceModal === "Equipment") setEquipment((items) => [...items, data]);
      if (resourceModal === "Chemical") setChemicals((items) => [...items, data]);

      setResourceSuccess(`${resourceModal} added successfully.`);
      setResourceModal("");
    } catch (error) {
      setResourceError(error.message || "Unable to save the record.");
    } finally {
      setResourceSaving(false);
    }
  };

  // SUBMIT AI INSPECTION
  const handleInspectionSubmit = async (event) => {
    event.preventDefault();

    if (!selectedLab) {
      setInspectionError("Please select a laboratory.");
      return;
    }

    if (!inspectionDescription.trim()) {
      setInspectionError("Please enter the inspection description.");
      return;
    }

    if (!selectedModels.includes("Gemini")) {
      setInspectionError("Gemini is required for the initial safety assessment.");
      return;
    }

    setInspectionLoading(true);
    setInspectionError("");
    setInspectionResult(null);

    try {
      const response = await authenticatedFetch(
        "/inspections/",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            inspection_type: inspectionType,
            input_description: inspectionDescription.trim(),
            laboratory_id: Number(selectedLab),
            selected_models: selectedModels,
            custom_prompt: customPrompt.trim() || null,
          }),
        },
        accessToken
      );

      const data = await response.json();

      if (!response.ok) {
        const message = Array.isArray(data.detail)
          ? data.detail.map((item) => item.msg).join(", ")
          : data.detail || "Inspection request failed.";

        throw new Error(message);
      }

      setInspectionResult(data);

      setInspections((previous) => [
        data,
        ...previous.filter((item) => item.id !== data.id),
      ]);

      setInspectionDescription("");
      await refreshAiUsage();
    } catch (error) {
      console.error("Inspection API error:", error);
      setInspectionError(
        error.message || "Unable to connect to the backend."
      );
    } finally {
      setInspectionLoading(false);
    }
  };

  // SAVE SETTINGS
  const handleSaveSettings = () => {
    localStorage.setItem(
      "labguard_admin_name",
      adminName.trim() || "Admin"
    );

    localStorage.setItem(
      "labguard_default_inspection",
      defaultInspection
    );

    setAdminName(adminName.trim() || "Admin");
    setInspectionType(defaultInspection);

    setSettingsMessage(
      "Your preferences have been saved in this browser."
    );

    setTimeout(() => setSettingsMessage(""), 4000);
  };

  // CHECK BACKEND CONNECTION
  const checkApiConnection = async () => {
    setApiChecking(true);
    setApiStatus("Checking...");

    try {
      const response = await fetch(`${API_URL}/`);

      if (!response.ok) {
        throw new Error("Backend did not respond successfully.");
      }

      setApiStatus("Connected");
    } catch (error) {
      console.error("API connection error:", error);
      setApiStatus("Disconnected");
    } finally {
      setApiChecking(false);
    }
  };

  // CHEMICAL STATISTICS
  const highHazardCount = chemicals.filter(
    (chemical) =>
      chemical.hazard_level?.toLowerCase() === "high"
  ).length;

  const agreedCount = inspections.filter(
    (item) => item.verification_status === "Agreed"
  ).length;

  const reviewCount = inspections.filter(
    (item) => item.status === "Awaiting Human Review"
  ).length;

  const budgetExceededCount = inspections.filter(
    (item) => item.status === "AI Budget Exceeded"
  ).length;

  // Provider-level usage records come from the dedicated backend audit endpoint.
  const successfulAiCalls = aiUsageRecords.filter((item) => item.call_status === "Success");
  const totalPromptTokens = aiUsageRecords.reduce((sum, item) => sum + Number(item.prompt_tokens || 0), 0);
  const totalCompletionTokens = aiUsageRecords.reduce((sum, item) => sum + Number(item.completion_tokens || 0), 0);
  const totalTokens = aiUsageRecords.reduce((sum, item) => sum + Number(item.total_tokens || 0), 0);
  const totalAiCost = aiUsageRecords.reduce((sum, item) => sum + Number(item.estimated_cost_usd || 0), 0);
  const uniqueProviders = [...new Set(aiUsageRecords.map((item) => item.provider).filter(Boolean))];

  // INITIAL AUTHENTICATION LOADING
  if (authLoading) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <ShieldCheck size={48} />
          <h2>LabGuard AI</h2>
          <p>Checking your login session...</p>
          <div className="auth-loader" />
        </div>
      </div>
    );
  }

  // LOGIN SCREEN
  if (!currentUser) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-brand-icon">
            <ShieldCheck size={45} />
          </div>

          <p className="auth-eyebrow">
            LABORATORY INTELLIGENCE PLATFORM
          </p>

          <h1>Welcome Back</h1>

          <p className="auth-description">
            Sign in to access your laboratory safety
            management dashboard.
          </p>

          <form onSubmit={handleLogin} className="auth-form">
            <label>Email Address</label>

            <div className="auth-input-wrapper">
              <Mail size={18} />
              <input
                type="email"
                value={loginEmail}
                onChange={(event) =>
                  setLoginEmail(event.target.value)
                }
                placeholder="Enter your email"
                autoComplete="username"
                required
              />
            </div>

            <label>Password</label>

            <div className="auth-input-wrapper">
              <LockKeyhole size={18} />
              <input
                type="password"
                value={loginPassword}
                onChange={(event) =>
                  setLoginPassword(event.target.value)
                }
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </div>

            {loginError && (
              <div className="auth-error">
                <AlertTriangle size={17} />
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={loginLoading}
            >
              {loginLoading
                ? "Signing in..."
                : "Sign In to LabGuard AI"}
              {!loginLoading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="auth-footer">
            <ShieldCheck size={15} />
            Secure administrator authentication
          </div>
        </div>
      </div>
    );
  }

  // MAIN APPLICATION
  return (
    <div className="app-shell">

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={42} />
          </div>

          <h2>LabGuard AI</h2>

          <p>
            Laboratory Intelligence
            <br />
            & Safety
          </p>
        </div>

        <nav>
          {navigation.map(([label, Icon]) => (
            <button
              key={label}
              className={`nav-item ${
                active === label ? "active" : ""
              }`}
              onClick={() => setActive(label)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="system-status">
          <ShieldCheck size={30} />

          <div>
            <strong>LabGuard AI</strong>
            <small>Laboratory Safety System</small>
          </div>

          <span className="status-dot" />
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* TOPBAR */}
        <header className="topbar">
          <div className="search-box">
            <Search size={19} />
            <input
              placeholder="Search laboratories, equipment..."
            />
          </div>

          <div className="profile">
            <Bell size={21} />

            <span className="avatar">
              {(adminName || "A").charAt(0).toUpperCase()}
            </span>

            <span>
              {currentUser.full_name || adminName}
            </span>

            <button
              type="button"
              className="logout-button"
              onClick={handleLogout}
              title="Sign out"
            >
              <LogOut size={18} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* DASHBOARD */}
        {active === "Dashboard" ? (
          <>
            <section className="welcome">
              <p className="eyebrow">
                LABORATORY INTELLIGENCE PLATFORM
              </p>

              <h1>
                Laboratory Safety & Inspection Overview
              </h1>

              <p>
                Monitor laboratory operations, review AI inspections,
                and track safety compliance.
              </p>

              <div className="accent-line" />
            </section>

            <section className="stats-grid">
              <Stat
                icon={FlaskConical}
                label="Total Laboratories"
                value={laboratories.length}
                change="Live"
              />

              <Stat
                icon={ShieldCheck}
                label="Safety Status"
                value="98%"
                change="Demo indicator"
              />

              <Stat
                icon={AlertTriangle}
                label="Awaiting Review"
                value={reviewCount}
                change="From inspection records"
              />

              <Stat
                icon={Layers}
                label="Inspections"
                value={inspections.length}
                change="Live from database"
              />
            </section>

            <section className="middle-grid">
              <div className="panel risk-panel">
                <h3>
                  <Activity /> Risk Overview
                </h3>

                <div className="risk-content">
                  <div className="donut">
                    <div>
                      <strong>98%</strong>
                      <small>Safe</small>
                    </div>
                  </div>

                  <div className="legend">
                    <p>
                      <i className="green" />
                      Low Risk <b>72%</b>
                    </p>

                    <p>
                      <i className="yellow" />
                      Medium Risk <b>18%</b>
                    </p>

                    <p>
                      <i className="red" />
                      High Risk <b>10%</b>
                    </p>
                  </div>
                </div>
              </div>

              <div className="panel pipeline-panel">
                <h3>
                  <ShieldCheck /> AI Verification Pipeline
                </h3>

                <div className="pipeline">
                  <Pipeline
                    name="Gemini"
                    detail="Assessment"
                    symbol="✦"
                  />

                  <ArrowRight />

                  <Pipeline
                    name="Groq"
                    detail="Verification"
                    symbol="ϟ"
                  />

                  <ArrowRight />

                  <Pipeline
                    name="Ollama"
                    detail="Fallback"
                    symbol="▦"
                  />
                </div>

                <div className="success-card">
                  <strong>{inspections.length}</strong>
                  <span>Recorded Inspections</span>
                  <TrendingUp />
                </div>
              </div>
            </section>

            <section className="bottom-grid">
              <div className="panel inspections">
                <h3>
                  <ClipboardList /> Recent Inspections
                </h3>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Inspection Type</th>
                        <th>Verification</th>
                        <th>Models Used</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {inspections.slice(0, 3).map((item) => (
                        <tr key={item.id}>
                          <td>#{item.id}</td>
                          <td>{item.inspection_type}</td>
                          <td>
                            {item.verification_status || "Pending"}
                          </td>
                          <td>{item.models_used || "Not Run"}</td>
                          <td>
                            <StatusTag status={item.status} />
                          </td>
                        </tr>
                      ))}

                      {inspections.length === 0 && (
                        <tr>
                          <td colSpan="5">
                            No inspection records available.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="action-card">
                <p className="eyebrow">
                  INTELLIGENT SAFETY MANAGEMENT
                </p>

                <h2>LabGuard AI</h2>

                <p>
                  Advanced AI-powered
                  <br />
                  Laboratory Safety Management
                </p>

                <button
                  onClick={() => setActive("AI Inspection")}
                >
                  Run New Inspection
                  <ArrowRight size={17} />
                </button>

                <img
                  src="/images/flask-art.png"
                  alt="Glowing crimson laboratory flask"
                  className="flask-art-image"
                />
              </div>
            </section>
          </>

        ) : active === "Laboratories" ? (

          <section className="page-placeholder">
            <PageHeading
              eyebrow="LABGUARD AI / RESOURCE MANAGEMENT"
              title="Laboratory Management"
              description="View and monitor registered laboratories."
            />

            <section className="stats-grid">
              <Stat
                icon={FlaskConical}
                label="Total Laboratories"
                value={laboratories.length}
                change="Live from database"
              />

              <Stat
                icon={Monitor}
                label="Registered Equipment"
                value={equipment.length}
                change="Across all records"
              />
            </section>

            <div className="panel inspections">
              <div style={resourceHeaderStyle}>
                <h3><FlaskConical /> Laboratory Directory</h3>
                <button type="button" style={addButtonStyle} onClick={() => { setResourceError(""); setResourceModal("Laboratory"); }}>
                  <Plus size={17} /> Add Laboratory
                </button>
              </div>

              {labLoading ? (
                <p>Loading laboratories...</p>
              ) : labError ? (
                <p>{labError}</p>
              ) : laboratories.length === 0 ? (
                <p>No laboratories registered yet.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Laboratory Name</th>
                        <th>Type</th>
                        <th>Location</th>
                        <th>Description</th>
                      </tr>
                    </thead>

                    <tbody>
                      {laboratories.map((lab) => (
                        <tr key={lab.id}>
                          <td>{lab.name}</td>
                          <td>{lab.lab_type}</td>
                          <td>{lab.location}</td>
                          <td>{lab.description || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

        ) : active === "Equipment" ? (

          <section className="page-placeholder">
            <PageHeading
              eyebrow="LABGUARD AI / RESOURCE MANAGEMENT"
              title="Equipment Management"
              description="View and monitor equipment registered in your laboratories."
            />

            <section className="stats-grid">
              <Stat
                icon={Monitor}
                label="Total Equipment"
                value={equipment.length}
                change="Live from database"
              />

              <Stat
                icon={ShieldCheck}
                label="Available"
                value={
                  equipment.filter(
                    (item) => item.status === "Available"
                  ).length
                }
                change="Current records"
              />
            </section>

            <div className="panel inspections">
              <div style={resourceHeaderStyle}>
                <h3><Monitor /> Equipment Inventory</h3>
                <button type="button" style={addButtonStyle} onClick={() => { setResourceError(""); setResourceModal("Equipment"); }}>
                  <Plus size={17} /> Add Equipment
                </button>
              </div>

              {equipmentLoading ? (
                <p>Loading equipment...</p>
              ) : equipmentError ? (
                <p>{equipmentError}</p>
              ) : equipment.length === 0 ? (
                <p>No equipment records found.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Equipment Name</th>
                        <th>Category</th>
                        <th>Serial Number</th>
                        <th>Status</th>
                        <th>Laboratory ID</th>
                      </tr>
                    </thead>

                    <tbody>
                      {equipment.map((item) => (
                        <tr key={item.id}>
                          <td>{item.name}</td>
                          <td>{item.category}</td>
                          <td>{item.serial_number}</td>
                          <td>
                            <span
                              className={`tag ${
                                item.status === "Available"
                                  ? "low"
                                  : "medium"
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td>{item.laboratory_id}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

        ) : active === "Chemicals" ? (

          <section className="page-placeholder">
            <PageHeading
              eyebrow="LABGUARD AI / SAFETY MANAGEMENT"
              title="Chemical Inventory"
              description="Monitor chemical quantities, storage locations and hazard levels."
            />

            <section className="stats-grid">
              <Stat
                icon={TestTube}
                label="Total Chemicals"
                value={chemicals.length}
                change="Live from database"
              />

              <Stat
                icon={AlertTriangle}
                label="High Hazard"
                value={highHazardCount}
                change="Requires attention"
              />

              <Stat
                icon={ShieldCheck}
                label="Laboratory Records"
                value={
                  new Set(
                    chemicals.map((item) => item.laboratory_id)
                  ).size
                }
                change="Linked laboratories"
              />
            </section>

            <div className="panel inspections">
              <div style={resourceHeaderStyle}>
                <h3><TestTube /> Chemical Inventory Records</h3>
                <button type="button" style={addButtonStyle} onClick={() => { setResourceError(""); setResourceModal("Chemical"); }}>
                  <Plus size={17} /> Add Chemical
                </button>
              </div>

              {chemicalLoading ? (
                <p>Loading chemicals...</p>
              ) : chemicalError ? (
                <p>{chemicalError}</p>
              ) : chemicals.length === 0 ? (
                <p>No chemical records found.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Chemical Name</th>
                        <th>Category</th>
                        <th>Quantity</th>
                        <th>Storage Location</th>
                        <th>Hazard Level</th>
                        <th>Expiry Date</th>
                        <th>Laboratory ID</th>
                      </tr>
                    </thead>

                    <tbody>
                      {chemicals.map((chemical) => (
                        <tr key={chemical.id}>
                          <td>
                            <strong>{chemical.name}</strong>
                            <br />
                            <small>{chemical.description}</small>
                          </td>
                          <td>{chemical.category}</td>
                          <td>
                            {chemical.quantity} {chemical.unit}
                          </td>
                          <td>{chemical.storage_location}</td>
                          <td>
                            <span
                              className={`tag ${
                                chemical.hazard_level?.toLowerCase() === "high"
                                  ? "high"
                                  : chemical.hazard_level?.toLowerCase() === "medium"
                                  ? "medium"
                                  : "low"
                              }`}
                            >
                              {chemical.hazard_level}
                            </span>
                          </td>
                          <td>{chemical.expiry_date}</td>
                          <td>{chemical.laboratory_id}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

        ) : active === "AI Inspection" ? (

          <section className="page-placeholder">
            <PageHeading
              eyebrow="LABGUARD AI / INTELLIGENT SAFETY WORKSPACE"
              title="AI Safety Inspection"
              description="Submit laboratory conditions for AI assessment and verification."
            />

            <div
              className="panel"
              style={{ padding: "28px", marginTop: "25px" }}
            >
              <h3>
                <ShieldCheck /> New Inspection
              </h3>

              <form
                onSubmit={handleInspectionSubmit}
                style={formLayoutStyle}
              >
                <label>
                  <strong>Inspection Type</strong>
                </label>

                <select
                  value={inspectionType}
                  onChange={(event) =>
                    setInspectionType(event.target.value)
                  }
                  style={formControlStyle}
                >
                  <option value="Safety Inspection">
                    Safety Inspection
                  </option>
                  <option value="Equipment Inspection">
                    Equipment Inspection
                  </option>
                  <option value="Chemical Safety Inspection">
                    Chemical Safety Inspection
                  </option>
                  <option value="General Laboratory Inspection">
                    General Laboratory Inspection
                  </option>
                </select>

                <label>
                  <strong>Select Laboratory</strong>
                </label>

                <select
                  value={selectedLab}
                  onChange={(event) =>
                    setSelectedLab(event.target.value)
                  }
                  style={formControlStyle}
                  disabled={labLoading}
                >
                  <option value="">
                    {labLoading
                      ? "Loading laboratories..."
                      : "Choose a laboratory"}
                  </option>

                  {laboratories.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      {lab.name} — {lab.location} (ID: {lab.id})
                    </option>
                  ))}
                </select>

                {labError && (
                  <p style={{ color: "#ff7777" }}>
                    {labError}
                  </p>
                )}

                <label>
                  <strong>Inspection Description</strong>
                </label>

                <textarea
                  rows={6}
                  value={inspectionDescription}
                  onChange={(event) =>
                    setInspectionDescription(event.target.value)
                  }
                  placeholder="Describe the laboratory conditions, safety concerns, equipment issues or chemical hazards..."
                  style={{
                    ...formControlStyle,
                    resize: "vertical",
                    minHeight: "140px",
                  }}
                />

                <div style={{ marginTop: "12px", position: "relative", zIndex: 5 }}>
                  <label style={{ display: "block", marginBottom: "12px" }}>
                    <strong>Select AI Models</strong>
                  </label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
                    {["Gemini", "Groq", "Ollama"].map((model) => {
                      const isSelected = selectedModels.includes(model);
                      return (
                        <button
                          key={model}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => {
                            setSelectedModels((previous) =>
                              previous.includes(model)
                                ? previous.filter((item) => item !== model)
                                : [...previous, model]
                            );
                          }}
                          style={{
                            appearance: "none",
                            WebkitAppearance: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            minWidth: "112px",
                            minHeight: "46px",
                            padding: "10px 18px",
                            border: isSelected ? "2px solid #8b5cf6" : "2px solid rgba(255,255,255,0.25)",
                            borderRadius: "10px",
                            background: isSelected ? "rgba(139,92,246,0.22)" : "rgba(255,255,255,0.04)",
                            color: "inherit",
                            font: "inherit",
                            fontWeight: 600,
                            cursor: "pointer",
                            pointerEvents: "auto",
                            userSelect: "none",
                            opacity: 1,
                          }}
                        >
                          <span style={{ marginRight: "8px" }}>{isSelected ? "✓" : "+"}</span>
                          {model}
                          <span style={{ marginLeft: "8px", fontSize: "11px", opacity: 0.75 }}>
                            {isSelected ? "Selected" : "Add"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <small style={{ display: "block", opacity: 0.75, marginTop: "10px" }}>
                    Click a model to select or deselect it. Gemini is currently required by the backend to submit an inspection. Groq and Ollama run only when selected.
                  </small>
                  <div style={{ marginTop: "8px", fontSize: "13px" }}>
                    Currently selected: <strong>{selectedModels.length ? selectedModels.join(", ") : "None"}</strong>
                  </div>
                </div>

                <label><strong>Custom AI Prompt (Optional)</strong></label>
                <textarea
                  rows={5}
                  value={customPrompt}
                  onChange={(event) => setCustomPrompt(event.target.value)}
                  placeholder="Add extra instructions for the selected AI models..."
                  style={{ ...formControlStyle, resize: "vertical" }}
                />

                {inspectionError && (
                  <div style={errorStyle}>
                    {inspectionError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    inspectionLoading ||
                    labLoading ||
                    laboratories.length === 0
                  }
                  style={submitButtonStyle}
                >
                  {inspectionLoading
                    ? "Processing Inspection..."
                    : "Run AI Inspection"}
                </button>
              </form>
            </div>

            {inspectionResult && (
              <div
                className="panel"
                style={{ padding: "28px", marginTop: "25px" }}
              >
                <h3>
                  <ShieldCheck /> Inspection Result
                </h3>

                <div style={{ marginTop: "20px", lineHeight: "1.8" }}>
                  <p>
                    <strong>Inspection ID:</strong>{" "}
                    {inspectionResult.id}
                  </p>

                  <p>
                    <strong>Inspection Type:</strong>{" "}
                    {inspectionResult.inspection_type}
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    {inspectionResult.status || "Not provided"}
                  </p>

                  <p><strong>AI Assessment:</strong></p>

                  <div style={resultTextStyle}>
                    {formatResult(inspectionResult.ai_assessment)}
                  </div>

                  <p><strong>Verification Result:</strong></p>

                  <div style={resultTextStyle}>
                    {formatResult(inspectionResult.verification_result)}
                  </div>

                  <p>
                    <strong>Verification Status:</strong>{" "}
                    {inspectionResult.verification_status || "Not provided"}
                  </p>

                  <p>
                    <strong>Models Used:</strong>{" "}
                    {inspectionResult.models_used || "Not provided"}
                  </p>

                  <p>
                    <strong>Laboratory ID:</strong>{" "}
                    {inspectionResult.laboratory_id}
                  </p>
                </div>
              </div>
            )}
          </section>

        ) : active === "Inspection History" ? (

          <section className="page-placeholder">
            <PageHeading
              eyebrow="LABGUARD AI / INSPECTION RECORDS"
              title="Inspection History"
              description="Review previous laboratory inspections and AI verification results."
            />

            <section className="stats-grid">
              <Stat
                icon={ClipboardList}
                label="Total Inspections"
                value={inspections.length}
                change="Live from database"
              />

              <Stat
                icon={ShieldCheck}
                label="Agreed Results"
                value={agreedCount}
                change="AI verification"
              />

              <Stat
                icon={AlertTriangle}
                label="Awaiting Review"
                value={reviewCount}
                change="Human attention"
              />

              <Stat
                icon={Activity}
                label="Budget Exceeded"
                value={budgetExceededCount}
                change="Budget blocked"
              />
            </section>

            <div className="panel inspections">
              <h3>
                <History /> All Inspection Records
              </h3>

              {historyLoading ? (
                <p>Loading inspection history...</p>
              ) : historyError ? (
                <p>{historyError}</p>
              ) : inspections.length === 0 ? (
                <p>No inspection records found.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Inspection Type</th>
                        <th>Description</th>
                        <th>Status</th>
                        <th>Verification</th>
                        <th>Models Used</th>
                        <th>Lab ID</th>
                      </tr>
                    </thead>

                    <tbody>
                      {inspections.map((item) => (
                        <tr key={item.id}>
                          <td>#{item.id}</td>
                          <td>{item.inspection_type}</td>
                          <td>
                            <div style={{ maxWidth: "260px" }}>
                              {item.input_description}
                            </div>
                          </td>
                          <td>
                            <StatusTag status={item.status} />
                          </td>
                          <td>
                            <span
                              className={`tag ${
                                item.verification_status === "Agreed"
                                  ? "low"
                                  : item.verification_status === "Disagreement"
                                  ? "high"
                                  : "medium"
                              }`}
                            >
                              {item.verification_status || "Pending"}
                            </span>
                          </td>
                          <td>{item.models_used || "Not Run"}</td>
                          <td>{item.laboratory_id}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

        ) : active === "AI Usage & Budget" ? (

          <section className="page-placeholder">
            <PageHeading
              eyebrow="LABGUARD AI / AI MONITORING"
              title="AI Usage & Budget"
              description="Review actual provider API calls, token usage, estimated costs and the configured budget."
            />

            <section className="stats-grid">
              <Stat icon={Activity} label="Recorded Provider Calls" value={aiUsageRecords.length} change="Audit log entries" />
              <Stat icon={Cpu} label="Successful Calls" value={successfulAiCalls.length} change="Provider responses" />
              <Stat icon={Gauge} label="Total Tokens" value={totalTokens.toLocaleString()} change={`Prompt ${totalPromptTokens.toLocaleString()} · Completion ${totalCompletionTokens.toLocaleString()}`} />
              <Stat icon={Wallet} label="Estimated API Cost" value={formatUSD(totalAiCost)} change="Recorded provider usage" />
            </section>

            <div className="panel" style={panelStyle}>
              <h3><Wallet /> Budget Overview</h3>
              {usageLoading ? <p>Loading budget information...</p> : aiBudget ? (
                <>
                  <div className="budget-grid">
                    <BudgetMetric label="Budget Limit" value={formatUSD(aiBudget.budget_limit_usd)} />
                    <BudgetMetric label="Total Spent" value={formatUSD(aiBudget.total_spent_usd)} />
                    <BudgetMetric label="Remaining Budget" value={formatUSD(aiBudget.remaining_budget_usd)} />
                  </div>
                  <p style={{ marginTop: "18px" }}>
                    <strong>Budget status: </strong>
                    <span className={`tag ${aiBudget.budget_exceeded ? "high" : aiBudget.budget_available === false ? "medium" : "low"}`}>
                      {aiBudget.budget_exceeded ? "Exceeded" : aiBudget.budget_available === false ? "Unavailable" : "Available"}
                    </span>
                  </p>
                  <small style={{ opacity: 0.7 }}>The limit is currently controlled by the backend AI_BUDGET_USD environment setting.</small>
                </>
              ) : <p>Budget information is not available yet. Run an inspection and refresh this page.</p>}
            </div>

            <div className="panel inspections" style={{ marginTop: "25px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "15px", flexWrap: "wrap" }}>
                <h3><Database /> Provider API Audit Log</h3>
                <button type="button" onClick={refreshAiUsage} disabled={usageLoading} style={secondaryButtonStyle}>
                  <RefreshCw size={16} /> {usageLoading ? "Refreshing..." : "Refresh Usage"}
                </button>
              </div>
              {usageError && <p style={{ color: "#ff7777", marginTop: "12px" }}>{usageError}</p>}
              {usageLoading ? <p>Loading provider audit records...</p> : aiUsageRecords.length === 0 ? (
                <p>No provider-level API calls have been recorded yet.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead><tr>
                      <th>Time</th><th>Inspection</th><th>Provider</th><th>Model</th><th>Status</th>
                      <th>Prompt Tokens</th><th>Completion Tokens</th><th>Total Tokens</th><th>Estimated Cost</th>
                    </tr></thead>
                    <tbody>
                      {aiUsageRecords.map((record) => (
                        <tr key={record.id}>
                          <td>{record.created_at ? new Date(record.created_at).toLocaleString() : "—"}</td>
                          <td>{record.inspection_id ? `#${record.inspection_id}` : "—"}</td>
                          <td><strong>{record.provider || "—"}</strong></td>
                          <td>{record.model_name || "—"}</td>
                          <td><span className={`tag ${record.call_status === "Success" ? "low" : "high"}`}>{record.call_status || "Unknown"}</span></td>
                          <td>{Number(record.prompt_tokens || 0).toLocaleString()}</td>
                          <td>{Number(record.completion_tokens || 0).toLocaleString()}</td>
                          <td>{Number(record.total_tokens || 0).toLocaleString()}</td>
                          <td>{formatUSD(record.estimated_cost_usd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p style={{ marginTop: "14px", opacity: 0.7, fontSize: "12px" }}>
                Each row represents a provider-level usage record returned by GET /inspections/usage. Local Ollama calls may report zero API cost.
              </p>
            </div>
          </section>

        ) : active === "Settings" ? (

          <section className="page-placeholder">
            <PageHeading
              eyebrow="LABGUARD AI / PREFERENCES"
              title="Settings"
              description="Manage your local dashboard preferences and check the backend connection."
            />

            <div className="panel" style={panelStyle}>
              <h3>
                <User /> Admin Preferences
              </h3>

              <div style={settingsFormStyle}>
                <label>
                  <strong>Admin Display Name</strong>
                </label>

                <input
                  type="text"
                  value={adminName}
                  onChange={(event) =>
                    setAdminName(event.target.value)
                  }
                  placeholder="Enter admin name"
                  style={formControlStyle}
                />

                <label>
                  <strong>Default Inspection Type</strong>
                </label>

                <select
                  value={defaultInspection}
                  onChange={(event) =>
                    setDefaultInspection(event.target.value)
                  }
                  style={formControlStyle}
                >
                  <option value="Safety Inspection">
                    Safety Inspection
                  </option>

                  <option value="Equipment Inspection">
                    Equipment Inspection
                  </option>

                  <option value="Chemical Safety Inspection">
                    Chemical Safety Inspection
                  </option>

                  <option value="General Laboratory Inspection">
                    General Laboratory Inspection
                  </option>
                </select>

                <button
                  type="button"
                  onClick={handleSaveSettings}
                  style={submitButtonStyle}
                >
                  <Save size={17} />
                  Save Preferences
                </button>

                {settingsMessage && (
                  <p style={{ color: "#8fe0a6" }}>
                    <CheckCircle
                      size={16}
                      style={{ verticalAlign: "middle" }}
                    />{" "}
                    {settingsMessage}
                  </p>
                )}
              </div>
            </div>

            <div
              className="panel"
              style={{ ...panelStyle, marginTop: "25px" }}
            >
              <h3>
                <Database /> Backend Connection
              </h3>

              <div style={settingsRowStyle}>
                <div>
                  <strong>Backend API</strong>
                  <p style={{ opacity: 0.7, marginTop: "5px" }}>
                    {API_URL}
                  </p>
                </div>

                <span
                  className={`tag ${
                    apiStatus === "Connected"
                      ? "low"
                      : apiStatus === "Disconnected"
                      ? "high"
                      : "medium"
                  }`}
                >
                  {apiStatus}
                </span>
              </div>

              <button
                type="button"
                onClick={checkApiConnection}
                disabled={apiChecking}
                style={secondaryButtonStyle}
              >
                <RefreshCw size={16} />
                {apiChecking
                  ? "Checking..."
                  : "Test Backend Connection"}
              </button>
            </div>

            <div
              className="panel"
              style={{ ...panelStyle, marginTop: "25px" }}
            >
              <h3>
                <ShieldCheck /> About LabGuard AI
              </h3>

              <div style={{ lineHeight: "1.9", marginTop: "15px" }}>
                <p>
                  <strong>Application:</strong> LabGuard AI
                </p>

                <p>
                  <strong>Purpose:</strong> AI-powered laboratory safety management
                </p>

                <p><strong>Frontend:</strong> React</p>
                <p><strong>Backend:</strong> FastAPI</p>
                <p><strong>Database:</strong> SQLite / SQLAlchemy</p>
                <p><strong>AI Workflow:</strong> Gemini, Groq and Ollama</p>
                <p>
                  <strong>Authentication:</strong> JWT Bearer Token
                </p>
              </div>
            </div>

            <p
              style={{
                opacity: 0.6,
                fontSize: "12px",
                marginTop: "15px",
              }}
            >
              Admin preferences are stored locally in this browser.
              They are not saved to the backend database.
            </p>
          </section>

        ) : null}

        {resourceModal && (
          <div style={modalOverlayStyle} onMouseDown={(event) => {
            if (event.target === event.currentTarget && !resourceSaving) setResourceModal("");
          }}>
            <section className="panel" style={resourceModalStyle} role="dialog" aria-modal="true" aria-labelledby="resource-modal-title">
              <div style={resourceHeaderStyle}>
                <h2 id="resource-modal-title">Add {resourceModal}</h2>
                <button type="button" aria-label="Close" style={modalCloseStyle} onClick={() => setResourceModal("")} disabled={resourceSaving}>
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleResourceCreate} style={resourceFormStyle}>
                <label><strong>Name *</strong></label>
                <input name="name" required minLength={2} maxLength={150} placeholder={resourceModal === "Chemical" ? "e.g. Ethanol" : resourceModal === "Equipment" ? "e.g. Digital Analytical Balance" : "e.g. Chemistry Laboratory"} style={formControlStyle} />

                {resourceModal === "Laboratory" && (
                  <>
                    <label><strong>Laboratory Type *</strong></label>
                    <input name="lab_type" required placeholder="e.g. Chemistry" style={formControlStyle} />
                    <label><strong>Location</strong></label>
                    <input name="location" placeholder="Building / room" style={formControlStyle} />
                    <label><strong>Description</strong></label>
                    <textarea name="description" rows={3} placeholder="Describe this laboratory" style={formControlStyle} />
                  </>
                )}

                {resourceModal === "Equipment" && (
                  <>
                    <label><strong>Category</strong></label>
                    <input name="category" placeholder="e.g. Measuring Instrument" style={formControlStyle} />
                    <label><strong>Serial Number</strong></label>
                    <input name="serial_number" placeholder="Unique serial number (optional)" style={formControlStyle} />
                    <label><strong>Status *</strong></label>
                    <select name="status" defaultValue="Available" required style={formControlStyle}>
                      <option value="Available">Available</option>
                      <option value="In Use">In Use</option>
                      <option value="Under Maintenance">Under Maintenance</option>
                      <option value="Out of Service">Out of Service</option>
                    </select>
                    <label><strong>Laboratory *</strong></label>
                    <select name="laboratory_id" required defaultValue="" style={formControlStyle}>
                      <option value="" disabled>Select laboratory</option>
                      {laboratories.map((lab) => <option key={lab.id} value={lab.id}>{lab.name} (ID: {lab.id})</option>)}
                    </select>
                    <label><strong>Description</strong></label>
                    <textarea name="description" rows={3} placeholder="Equipment details" style={formControlStyle} />
                  </>
                )}

                {resourceModal === "Chemical" && (
                  <>
                    <label><strong>Category</strong></label>
                    <input name="category" placeholder="e.g. Solvent" style={formControlStyle} />
                    <div style={resourceTwoColumnStyle}>
                      <div><label><strong>Quantity *</strong></label><input name="quantity" type="number" min="0" step="1" required style={formControlStyle} /></div>
                      <div><label><strong>Unit *</strong></label><input name="unit" required placeholder="mL, g, L" style={formControlStyle} /></div>
                    </div>
                    <label><strong>Storage Location</strong></label>
                    <input name="storage_location" placeholder="e.g. Chemical cabinet A" style={formControlStyle} />
                    <label><strong>Hazard Level *</strong></label>
                    <select name="hazard_level" required defaultValue="" style={formControlStyle}>
                      <option value="" disabled>Select hazard level</option>
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                    <label><strong>Expiry Date</strong></label>
                    <input name="expiry_date" type="date" style={formControlStyle} />
                    <label><strong>Laboratory *</strong></label>
                    <select name="laboratory_id" required defaultValue="" style={formControlStyle}>
                      <option value="" disabled>Select laboratory</option>
                      {laboratories.map((lab) => <option key={lab.id} value={lab.id}>{lab.name} (ID: {lab.id})</option>)}
                    </select>
                    <label><strong>Description</strong></label>
                    <textarea name="description" rows={3} placeholder="Chemical details" style={formControlStyle} />
                  </>
                )}

                {resourceError && <div style={errorStyle}>{resourceError}</div>}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                  <button type="button" style={secondaryButtonStyle} onClick={() => setResourceModal("")} disabled={resourceSaving}>Cancel</button>
                  <button type="submit" style={submitButtonStyle} disabled={resourceSaving || ((resourceModal === "Equipment" || resourceModal === "Chemical") && laboratories.length === 0)}>
                    <Save size={17} /> {resourceSaving ? "Saving..." : `Save ${resourceModal}`}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {resourceSuccess && (
          <div role="status" style={resourceToastStyle}>
            <CheckCircle size={17} /> {resourceSuccess}
            <button type="button" onClick={() => setResourceSuccess("")} style={toastCloseStyle}><X size={15} /></button>
          </div>
        )}
      </main>
    </div>
  );
}

// HELPERS

function parseValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  return null;
}

function findBudgetObject(value) {
  if (!value || typeof value !== "object") return null;

  const hasBudgetFields =
    Object.prototype.hasOwnProperty.call(value, "budget_limit_usd") ||
    Object.prototype.hasOwnProperty.call(value, "total_spent_usd") ||
    Object.prototype.hasOwnProperty.call(value, "remaining_budget_usd");

  if (hasBudgetFields) return value;

  for (const child of Object.values(value)) {
    if (child && typeof child === "object") {
      const result = findBudgetObject(child);
      if (result) return result;
    }
  }

  return null;
}

function getLatestBudget(records) {
  const ordered = [...records].sort(
    (a, b) => (b.id || 0) - (a.id || 0)
  );

  for (const record of ordered) {
    const parsed = parseValue(record.verification_result);
    const budget = findBudgetObject(parsed);

    if (budget) return budget;
  }

  return null;
}

function getModelUsage(records) {
  const counts = {};

  records.forEach((record) => {
    if (!record.models_used) return;

    const names = String(record.models_used)
      .split(/[,;+>]/)
      .map((name) => name.trim())
      .filter(Boolean);

    const uniqueNames = [...new Set(names)];

    uniqueNames.forEach((name) => {
      counts[name] = (counts[name] || 0) + 1;
    });
  });

  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

function formatUSD(value) {
  if (value === null || value === undefined || value === "") {
    return "Unavailable";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) return "Unavailable";

  return `$${number.toFixed(6)}`;
}

function formatResult(value) {
  if (value === null || value === undefined || value === "") {
    return "No result returned.";
  }

  if (typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }

  try {
    const parsed = JSON.parse(value);

    if (typeof parsed === "object" && parsed !== null) {
      return JSON.stringify(parsed, null, 2);
    }

    return String(parsed);
  } catch {
    return String(value);
  }
}

// REUSABLE COMPONENTS

function PageHeading({ eyebrow, title, description }) {
  return (
    <>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{description}</p>
    </>
  );
}

function StatusTag({ status }) {
  const value = status || "Unknown";

  const className =
    value === "AI Budget Exceeded"
      ? "high"
      : value === "Awaiting Human Review"
      ? "medium"
      : "low";

  return <span className={`tag ${className}`}>{value}</span>;
}

function Stat({ icon: Icon, label, value, change }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">
        <Icon size={25} />
      </div>

      <div className="stat-info">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>
          {change} <TrendingUp size={13} />
        </small>
      </div>
    </div>
  );
}

function Pipeline({ name, detail, symbol }) {
  return (
    <div className="pipeline-step">
      <span className="pipeline-symbol">{symbol}</span>
      <strong>{name}</strong>
      <small>{detail}</small>
      <span className="check">✓</span>
    </div>
  );
}

function BudgetMetric({ label, value }) {
  return (
    <div className="budget-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// STYLES

const panelStyle = {
  padding: "28px",
  marginTop: "25px",
};

const formLayoutStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  maxWidth: "750px",
  marginTop: "24px",
};

const settingsFormStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "15px",
  maxWidth: "650px",
  marginTop: "22px",
};

const settingsRowStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "15px",
  flexWrap: "wrap",
  margin: "20px 0",
};

const formControlStyle = {
  width: "100%",
  padding: "13px",
  color: "#fff0dc",
  background: "#151112",
  border: "1px solid #493438",
  borderRadius: "8px",
  fontSize: "14px",
  fontFamily: "inherit",
};

const submitButtonStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "9px",
  padding: "14px 20px",
  background: "#790b13",
  color: "#fff0dc",
  border: "none",
  borderRadius: "9px",
  fontWeight: "600",
  cursor: "pointer",
};

const secondaryButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "9px",
  padding: "12px 18px",
  background: "rgba(121,11,19,0.2)",
  color: "#fff0dc",
  border: "1px solid #790b13",
  borderRadius: "8px",
  fontWeight: "600",
  cursor: "pointer",
};

const errorStyle = {
  padding: "12px",
  borderRadius: "8px",
  background: "rgba(255, 70, 70, 0.10)",
  color: "#ff7777",
};

const resultTextStyle = {
  padding: "14px",
  margin: "8px 0 18px",
  background: "rgba(255,255,255,0.04)",
  borderRadius: "8px",
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
};

const emptyInfoStyle = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  textAlign: "center",
  gap: "12px",
  padding: "35px 15px",
  opacity: 0.8,
};

const progressTrackStyle = {
  width: "100%",
  height: "12px",
  borderRadius: "20px",
  background: "rgba(255,255,255,0.10)",
  overflow: "hidden",
};

const progressFillStyle = {
  height: "100%",
  background: "#a52a35",
  borderRadius: "20px",
  transition: "width 0.3s ease",
};

const resourceHeaderStyle = {
  display: "flex", alignItems: "center", justifyContent: "space-between",
  gap: "14px", flexWrap: "wrap", marginBottom: "18px",
};
const addButtonStyle = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px",
  padding: "11px 16px", background: "#790b13", color: "#fff0dc",
  border: "1px solid #a52a35", borderRadius: "9px", fontWeight: 600, cursor: "pointer",
};
const modalOverlayStyle = {
  position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.78)",
  display: "flex", alignItems: "center", justifyContent: "center", padding: "20px",
};
const resourceModalStyle = {
  width: "min(650px, 100%)", maxHeight: "90vh", overflowY: "auto",
  padding: "26px", background: "#111012", border: "1px solid rgba(255,240,220,0.16)",
  boxShadow: "0 20px 70px rgba(0,0,0,0.5)",
};
const modalCloseStyle = {
  display: "inline-flex", padding: "8px", color: "#fff0dc", background: "transparent",
  border: "1px solid rgba(255,240,220,0.2)", borderRadius: "8px", cursor: "pointer",
};
const resourceFormStyle = { display: "flex", flexDirection: "column", gap: "11px", marginTop: "18px" };
const resourceTwoColumnStyle = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "14px" };
const resourceToastStyle = {
  position: "fixed", right: "24px", bottom: "24px", zIndex: 1100,
  display: "flex", alignItems: "center", gap: "10px", padding: "13px 16px",
  color: "#fff0dc", background: "#173b28", border: "1px solid #397a50", borderRadius: "10px",
};
const toastCloseStyle = { display: "inline-flex", color: "inherit", background: "transparent", border: 0, cursor: "pointer" };

export default App;
