import { Toaster } from "react-hot-toast";
import { useAuditStore } from "./store/auditStore";
import AuditForm from "./components/AuditForm";
import ReportViewer from "./components/ReportViewer";
import LoadingOverlay from "./components/LoadingOverlay";
import logo from "./assets/magician-magic.svg";

function App() {
  const { currentReport, isLoading } = useAuditStore();

  return (
    <div className="app">
      <Toaster position="top-right" />

      <header className="header">
        <h1>
          <img src={logo} width={32} height={32} alt="Help Me" />
          Figma Magic Tool
        </h1>
      </header>

      <main className={`main ${currentReport ? "has-report" : ""}`}>
        <AuditForm />
        {currentReport && <ReportViewer report={currentReport} />}
      </main>

      {isLoading && <LoadingOverlay />}
    </div>
  );
}

export default App;
