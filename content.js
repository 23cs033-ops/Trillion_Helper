// === Gemini Response Listener ===
window.addEventListener("message", (event) => {
  if (event.source !== window || event.data.type !== "GEMINI_RESPONSE") return;

  const { answer, mode } = event.data;
  let popup = document.getElementById("trillion-helper-popup");
  if (popup) popup.remove();

  popup = document.createElement("div");
  popup.id = "trillion-helper-popup";
  popup.style.position = "fixed";
  popup.style.bottom = "20px";
  popup.style.right = "20px";
  popup.style.zIndex = "99999";
  popup.style.background = "#fff";
  popup.style.border = "1px solid #ccc";
  popup.style.borderRadius = "8px";
  popup.style.boxShadow = "0 4px 8px rgba(0,0,0,0.1)";
  popup.style.padding = "12px";
  popup.style.width = "500px";
  popup.style.maxHeight = "400px";
  popup.style.overflowY = "auto";
  popup.style.fontFamily = "monospace";

  // === Mode: Open Field (paste/edit) ===
  if (mode === "openField") {
    popup.innerHTML = `
      <div style="display:flex;justify-content:flex-end;">
        <button id="close-gemini-popup">Close</button>
      </div>
      <h3>Open Field (Paste / Edit)</h3>
      <textarea id="gemini-edit-field" style="width:100%;min-height:80px;height:auto;overflow:hidden;border:1px solid #ccc;border-radius:4px;padding:6px;"></textarea>
      <div style="margin-top:8px;display:flex;gap:8px;justify-content:flex-end;">
        <button id="copy-gemini-answer">Copy</button>
        <button id="paste-gemini-answer">Paste</button>
        <button id="insert-gemini-answer">Insert</button>
      </div>
    `;
    document.body.appendChild(popup);

    const textArea = document.getElementById("gemini-edit-field");
    // dynamic expand
    textArea.addEventListener("input", () => {
      textArea.style.height = "auto";
      textArea.style.height = textArea.scrollHeight + "px";
    });

    // Copy
    document.getElementById("copy-gemini-answer").addEventListener("click", () => {
      navigator.clipboard.writeText(textArea.value);
    });

    // Paste
    document.getElementById("paste-gemini-answer").addEventListener("click", () => {
      const active = document.activeElement;
      if (active && (active.tagName === "TEXTAREA" || (active.tagName === "INPUT" && active.type === "text"))) {
        active.value += textArea.value;
      } else {
        alert("Please focus on a text box or editor before pasting.");
      }
    });

    // Insert into editor
    document.getElementById("insert-gemini-answer").addEventListener("click", () => {
      insertIntoFocusedEditor(textArea.value);
    });

    // Close button only
    document.getElementById("close-gemini-popup").addEventListener("click", () => popup.remove());

  // === Mode: One Mark / Coding ===
  } else {
    popup.innerHTML = `
      <h3>${mode === "askOneMark" ? "Answer (1 Mark)" : "Coding Answer"}</h3>
      <pre style="white-space:pre-wrap;background:#f9f9f9;padding:6px;border-radius:4px;">${escapeHTML(answer)}</pre>
      <div style="margin-top:8px;display:flex;gap:8px;justify-content:flex-end;">
        <button id="copy-gemini-answer">Copy</button>
        <button id="paste-gemini-answer">Paste</button>
        <button id="insert-gemini-answer">Insert</button>
      </div>
    `;
    document.body.appendChild(popup);

    // Copy
    document.getElementById("copy-gemini-answer").addEventListener("click", () => {
      navigator.clipboard.writeText(answer);
    });

    // Paste
    document.getElementById("paste-gemini-answer").addEventListener("click", () => {
      const active = document.activeElement;
      if (active && (active.tagName === "TEXTAREA" || (active.tagName === "INPUT" && active.type === "text"))) {
        active.value += answer;
      } else {
        alert("Please focus on a text box or editor before pasting.");
      }
    });

    // Insert
    document.getElementById("insert-gemini-answer").addEventListener("click", () => {
      setTimeout(() => {
      insertIntoFocusedEditor(answer);
      },2000);
    });

    // Close when clicking outside popup (but NOT editors)
    const closeOnOutsideClick = (e) => {
      const target = e.target;
      const isEditor =
        (target.tagName === "TEXTAREA" ||
         (target.tagName === "INPUT" && target.type === "text") ||
         target.isContentEditable ||
         target.closest(".CodeMirror") ||
         target.closest(".monaco-editor"));

      if (!popup.contains(target) && !isEditor) {
        popup.remove();
        document.removeEventListener("click", closeOnOutsideClick);
      }
    };
    setTimeout(() => document.addEventListener("click", closeOnOutsideClick), 100);
  }
});

// === Escape HTML Helper ===
function escapeHTML(str) {
  if (!str) return "";
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// === Insert into Focused Editor ===
function insertIntoFocusedEditor(code) {
  const active = document.activeElement;

  // textarea / input
  if (active && (active.tagName === "TEXTAREA" || (active.tagName === "INPUT" && active.type === "text"))) {
    const start = active.selectionStart;
    const end = active.selectionEnd;
    const before = active.value.substring(0, start);
    const after = active.value.substring(end);
    active.value = before + code + after;

    const newPos = start + code.length;
    active.selectionStart = active.selectionEnd = newPos;
    active.focus();
    active.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }

  // contenteditable
  if (active && active.isContentEditable) {
    document.execCommand("insertText", false, code);
    active.focus();
    return;
  }

  // CodeMirror
  if (active && active.closest(".CodeMirror")) {
    const cm = active.closest(".CodeMirror").CodeMirror;
    cm.replaceSelection(code);
    cm.focus();
    return;
  }

  // Monaco
  if (active && active.closest(".monaco-editor")) {
    active.dispatchEvent(
      new InputEvent("beforeinput", {
        data: code,
        inputType: "insertText",
        bubbles: true,
        cancelable: true
      })
    );
    active.focus();
    return;
  }

  alert("Please focus on a text area or coding editor before inserting.");
}

// === Gemini Request Handler ===
chrome.runtime.onMessage.addListener(async (message) => {
  const apiKey = "AIzaSyB7VvfFZMxQhmjIeIaKbx9ssGcwSHIDTx8"; // replace
  const model = "models/gemini-2.5-flash";

  if (message.type === "openField") {
    window.postMessage({ type: "GEMINI_RESPONSE", answer: "", mode: "openField" }, "*");
    return;
  }

  if (message.type === "askOneMark" || message.type === "askCoding") {
    let prompt = message.text;
    if (message.type === "askOneMark") {
      prompt += "\n\nGive a very short direct answer (1 mark style).";
    } else {
      prompt += "\n\nRespond only with properly formatted java code, no explanation.";
    }

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }]
          })
        }
      );
      const data = await res.json();
      const answer = data.candidates?.[0]?.content?.parts?.[0]?.text || "No response.";
      window.postMessage({ type: "GEMINI_RESPONSE", answer, mode: message.type }, "*");
    } catch (err) {
      window.postMessage({ type: "GEMINI_RESPONSE", answer: "Error: " + err.message, mode: message.type }, "*");
    }
  }
});
