import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { api } from "./api";
import type { AiChatMessage, AiStatus, InventoryInsight } from "./types";
import "./ai.css";

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const QUICK_PROMPTS = [
  "Produk apa saja yang stoknya menipis atau habis?",
  "Berapa total nilai inventaris toko saat ini?",
  "Kategori mana yang punya produk terbanyak?",
  "Buatkan prioritas restock untuk minggu ini",
];

function toMessage(e: unknown) {
  return e instanceof Error ? e.message : "Terjadi kesalahan saat memanggil AI";
}

interface AiAssistantPanelProps {
  aiStatus: AiStatus | null;
}

export default function AiAssistantPanel({ aiStatus }: AiAssistantPanelProps) {
  const [activeTab, setActiveTab] = useState<"insights" | "chat">("insights");

  // State Analisis Stok
  const [insight, setInsight] = useState<InventoryInsight | null>(null);
  const [loadingInsight, setLoadingInsight] = useState(false);

  // State Chat
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [aiError, setAiError] = useState("");

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sendingChat]);

  const isConfigured = aiStatus?.configured ?? false;

  async function handleAnalyze() {
    setAiError("");
    setLoadingInsight(true);
    try {
      const result = await api.getAiInsights();
      setInsight(result);
    } catch (err) {
      setAiError(toMessage(err));
    } finally {
      setLoadingInsight(false);
    }
  }

  async function sendQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || sendingChat) return;

    setAiError("");
    const historyToSend = messages.slice(-10);
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setSendingChat(true);

    try {
      const res = await api.aiChat(trimmed, historyToSend);
      setMessages((prev) => [...prev, { role: "model", text: res.reply }]);
    } catch (err) {
      setAiError(toMessage(err));
    } finally {
      setSendingChat(false);
    }
  }

  function handleChatSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <section className="card ai-card">
      <div className="ai-header">
        <div className="ai-title-wrap">
          <h2>✨ Asisten AI Gemini</h2>
          {aiStatus && <span className="ai-model-pill">{aiStatus.model}</span>}
        </div>
        {aiStatus && (
          <span
            className={`ai-status-dot ${isConfigured ? "ready" : "missing"}`}
          >
            {isConfigured ? "Gemini Terhubung" : "API Key Belum Diatur"}
          </span>
        )}
      </div>

      {aiStatus && !isConfigured && (
        <div className="ai-warning">
          Tambahkan <code>GEMINI_API_KEY</code> ke file{" "}
          <code>inventaris-be/.env</code> lalu restart server backend untuk
          mengaktifkan fitur Gemini AI.
        </div>
      )}

      {aiError && (
        <div className="error">
          {aiError}
          <button onClick={() => setAiError("")}>×</button>
        </div>
      )}

      <div className="ai-tabs">
        <button
          type="button"
          className={`ai-tab ${activeTab === "insights" ? "active" : ""}`}
          onClick={() => setActiveTab("insights")}
        >
          Analisis &amp; Restock
        </button>
        <button
          type="button"
          className={`ai-tab ${activeTab === "chat" ? "active" : ""}`}
          onClick={() => setActiveTab("chat")}
        >
          Chat Inventaris
        </button>
      </div>

      {activeTab === "insights" && (
        <div>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="muted">
              Analisis otomatis kesehatan stok &amp; rekomendasi restock
              berdasarkan data inventaris terkini.
            </span>
            <button
              type="button"
              className="ai-btn"
              disabled={!isConfigured || loadingInsight}
              onClick={handleAnalyze}
            >
              {loadingInsight
                ? "Menganalisis..."
                : insight
                  ? "Perbarui Analisis"
                  : "✨ Analisis Stok Sekarang"}
            </button>
          </div>

          {insight && (
            <div style={{ marginTop: 14 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className={`ai-health-badge ${insight.healthStatus}`}>
                  Status: {insight.healthStatus}
                </span>
                <span className="muted">
                  Diperbarui:{" "}
                  {new Date(insight.generatedAt).toLocaleTimeString("id-ID")}
                </span>
              </div>

              <div className="ai-stats-grid">
                <div className="ai-stat-box">
                  <div className="ai-stat-label">Total Produk</div>
                  <div className="ai-stat-value">
                    {insight.stats.totalProducts}
                  </div>
                </div>
                <div className="ai-stat-box">
                  <div className="ai-stat-label">Nilai Inventaris</div>
                  <div className="ai-stat-value">
                    {rupiah.format(insight.stats.totalInventoryValue)}
                  </div>
                </div>
                <div className="ai-stat-box">
                  <div className="ai-stat-label">Stok Menipis</div>
                  <div className="ai-stat-value">
                    {insight.stats.lowStockCount}
                  </div>
                </div>
                <div className="ai-stat-box">
                  <div className="ai-stat-label">Stok Habis</div>
                  <div className="ai-stat-value">
                    {insight.stats.outOfStockCount}
                  </div>
                </div>
              </div>

              <p className="ai-summary">{insight.summary}</p>

              {insight.highlights.length > 0 && (
                <ul className="ai-highlights">
                  {insight.highlights.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}

              {insight.restockRecommendations.length > 0 ? (
                <div>
                  <strong style={{ fontSize: "0.92rem" }}>
                    Rekomendasi Prioritas Restock
                  </strong>
                  <table>
                    <thead>
                      <tr>
                        <th>Produk</th>
                        <th>SKU</th>
                        <th>Stok / Min</th>
                        <th>Saran Tambah</th>
                        <th>Alasan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {insight.restockRecommendations.map((rec, idx) => (
                        <tr key={`${rec.sku}-${idx}`}>
                          <td>{rec.productName}</td>
                          <td>{rec.sku}</td>
                          <td>
                            {rec.currentStock} / {rec.minStock}
                          </td>
                          <td>
                            <strong>+{rec.suggestedRestock}</strong>
                          </td>
                          <td>{rec.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="muted">
                  Tidak ada rekomendasi restock mendesak saat ini.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === "chat" && (
        <div>
          <div className="ai-chat-suggestions">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                className="ai-suggestion-chip"
                disabled={!isConfigured || sendingChat}
                onClick={() => void sendQuestion(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <div className="ai-chat-log">
            {messages.length === 0 && (
              <div className="ai-chat-empty">
                Tanyakan apa saja tentang stok, produk, kategori, atau strategi
                restock toko Anda kepada Gemini.
              </div>
            )}
            {messages.map((msg, idx) => (
              <div key={idx} className={`ai-bubble ${msg.role}`}>
                {msg.text}
              </div>
            ))}
            {sendingChat && (
              <div className="ai-bubble model">
                <em>Gemini sedang menganalisis data inventaris...</em>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form className="ai-chat-form" onSubmit={handleChatSubmit}>
            <input
              placeholder="Tanya Gemini soal inventaris toko..."
              value={input}
              disabled={!isConfigured || sendingChat}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              className="ai-btn"
              disabled={!isConfigured || sendingChat || !input.trim()}
            >
              {sendingChat ? "Mengirim..." : "Kirim"}
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => setMessages([])}
              >
                Reset
              </button>
            )}
          </form>
        </div>
      )}
    </section>
  );
}
