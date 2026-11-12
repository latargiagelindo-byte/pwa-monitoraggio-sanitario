import "./style.css";
import {
  type AppData,
  type Medication,
  exportJson,
  importJson,
  loadData,
  saveData,
  todayKey,
} from "./storage";

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("App root missing");
const app: HTMLDivElement = root;

let data: AppData = loadData();
let statusText = "";

function uid(): string {
  return crypto.randomUUID();
}

function setStatus(msg: string): void {
  statusText = msg;
  const el = document.querySelector<HTMLParagraphElement>("#status");
  if (el) el.textContent = msg;
}

function persist(): void {
  saveData(data);
  render();
}

function takenToday(medId: string): boolean {
  const day = todayKey();
  return data.intakes.some((i) => i.medicationId === medId && i.date === day);
}

function markTaken(medId: string): void {
  if (takenToday(medId)) return;
  const now = new Date();
  data.intakes.unshift({
    id: uid(),
    medicationId: medId,
    date: todayKey(now),
    takenAt: now.toISOString(),
  });
  setStatus("Assunzione segnata.");
  persist();
}

function removeMedication(medId: string): void {
  data.medications = data.medications.filter((m) => m.id !== medId);
  data.intakes = data.intakes.filter((i) => i.medicationId !== medId);
  setStatus("Farmaco rimosso.");
  persist();
}

function addMedication(name: string, dose: string, time: string): void {
  const med: Medication = {
    id: uid(),
    name,
    dose,
    time,
    createdAt: new Date().toISOString(),
  };
  data.medications.unshift(med);
  setStatus("Farmaco aggiunto.");
  persist();
}

function historyFor(medId: string) {
  return data.intakes
    .filter((i) => i.medicationId === medId)
    .slice(0, 7)
    .map((i) => {
      const when = new Date(i.takenAt);
      return {
        date: i.date,
        time: when.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }),
      };
    });
}

function downloadBackup(): void {
  const blob = new Blob([exportJson(data)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `backup-sanitario-${todayKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  setStatus("Backup esportato.");
}

async function onImportFile(file: File): Promise<void> {
  const text = await file.text();
  data = importJson(text);
  saveData(data);
  setStatus("Backup importato.");
  render();
}

function render(): void {
  const meds = data.medications;
  app.innerHTML = `
    <header class="hero">
      <h1 class="brand">Monitoraggio Sanitario</h1>
      <p class="lead">I tuoi farmaci restano sul telefono. Niente cloud, niente account.</p>
    </header>

    <section class="panel" aria-labelledby="add-title">
      <h2 id="add-title">Aggiungi farmaco</h2>
      <form class="form-grid" id="add-form">
        <label>Nome
          <input name="name" required maxlength="80" autocomplete="off" placeholder="Es. Paracetamolo" />
        </label>
        <label>Dosaggio
          <input name="dose" required maxlength="40" autocomplete="off" placeholder="Es. 500 mg" />
        </label>
        <label>Orario
          <input name="time" type="time" required />
        </label>
        <div class="actions">
          <button class="primary" type="submit">Salva farmaco</button>
        </div>
      </form>
    </section>

    <section class="panel" aria-labelledby="today-title">
      <h2 id="today-title">Oggi</h2>
      ${
        meds.length === 0
          ? `<p class="empty">Nessun farmaco. Aggiungine uno sopra.</p>`
          : `<ul class="list">${meds
              .map((m) => {
                const done = takenToday(m.id);
                const hist = historyFor(m.id);
                return `
                <li class="card">
                  <div class="card-top">
                    <div>
                      <h3 class="med-name">${escapeHtml(m.name)}</h3>
                      <p class="meta">${escapeHtml(m.dose)} · ore ${escapeHtml(m.time)}</p>
                    </div>
                    <span class="badge ${done ? "ok" : "wait"}">${done ? "Preso" : "Da fare"}</span>
                  </div>
                  <div class="actions">
                    <button class="primary" type="button" data-take="${m.id}" ${done ? "disabled" : ""}>
                      ${done ? "Già segnato" : "Segna assunzione"}
                    </button>
                    <button class="danger" type="button" data-remove="${m.id}">Rimuovi</button>
                  </div>
                  <div class="history" aria-label="Storico recente">
                    ${
                      hist.length === 0
                        ? `<p class="empty">Nessuna assunzione ancora.</p>`
                        : hist
                            .map(
                              (h) =>
                                `<div class="history-item"><span>${escapeHtml(h.date)}</span><span>${escapeHtml(h.time)}</span></div>`
                            )
                            .join("")
                    }
                  </div>
                </li>`;
              })
              .join("")}</ul>`
      }
    </section>

    <section class="panel" aria-labelledby="backup-title">
      <h2 id="backup-title">Backup</h2>
      <p class="empty">Esporta o importa un file JSON. Resta sul tuo dispositivo.</p>
      <div class="actions">
        <button class="secondary" type="button" id="export-btn">Esporta Backup</button>
        <label class="file-btn">Importa Backup
          <input id="import-input" type="file" accept="application/json,.json" />
        </label>
      </div>
      <p class="status" id="status" role="status">${escapeHtml(statusText)}</p>
    </section>
  `;

  document.querySelector<HTMLFormElement>("#add-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const name = String(fd.get("name") || "").trim();
    const dose = String(fd.get("dose") || "").trim();
    const time = String(fd.get("time") || "").trim();
    if (!name || !dose || !time) return;
    addMedication(name, dose, time);
  });

  document.querySelectorAll<HTMLButtonElement>("[data-take]").forEach((btn) => {
    btn.addEventListener("click", () => markTaken(btn.dataset.take || ""));
  });
  document.querySelectorAll<HTMLButtonElement>("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (confirm("Rimuovere questo farmaco e il suo storico?")) {
        removeMedication(btn.dataset.remove || "");
      }
    });
  });
  document.querySelector<HTMLButtonElement>("#export-btn")?.addEventListener("click", downloadBackup);
  document.querySelector<HTMLInputElement>("#import-input")?.addEventListener("change", async (e) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await onImportFile(file);
    } catch {
      setStatus("Import fallito: file non valido.");
    } finally {
      input.value = "";
    }
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* offline registration can fail on first local preview */
    });
  });
}
