const leadsEndpoint = "https://85-209-150-81.sslip.io/landing/leads";
// const leadsEndpoint = "http://localhost:4001/leads";

export function initSubscribe(getCopy) {
  const form = document.getElementById("subscribe-form");
  const input = form.elements.email;
  const button = form.querySelector("[data-submit]");
  const status = document.getElementById("subscribe-status");
  const description = document.getElementById("subscribe-description");
  const prompt = description.querySelector(".subscribe__prompt");
  const success = description.querySelector(".subscribe__success");
  // Selection APIs require type="text", so email validation uses a separate input.
  const emailValidator = document.createElement("input");
  emailValidator.type = "email";
  emailValidator.required = true;
  let state = "";
  let isSending = false;

  const renderStatus = () => {
    const isSuccess = state === "success";
    description.classList.toggle("is-success", isSuccess);
    prompt.setAttribute("aria-hidden", String(isSuccess));
    success.setAttribute("aria-hidden", String(!isSuccess));
    status.classList.toggle(
      "visually-hidden",
      isSuccess || state === "sending",
    );
    status.textContent = state ? getCopy()[state] : "";
    status.dataset.state = ["invalidEmail", "failure"].includes(state)
      ? "error"
      : state;
  };

  document.addEventListener("landing:language", () => renderStatus());
  input.addEventListener("input", () => {
    input.removeAttribute("aria-invalid");
    if (!isSending) {
      state = "";
      renderStatus();
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSending) return;

    const email = input.value.trim();
    input.value = email;
    emailValidator.value = email;
    if (
      !emailValidator.validity.valid ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      state = "invalidEmail";
      input.setAttribute("aria-invalid", "true");
      renderStatus();
      input.focus();
      return;
    }

    input.removeAttribute("aria-invalid");
    isSending = true;
    button.disabled = true;
    input.disabled = true;
    button.setAttribute("aria-busy", "true");
    state = "sending";
    renderStatus();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(leadsEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, locale: document.documentElement.lang }),
        signal: controller.signal,
      });
      if (!response.ok)
        throw new Error(`Lead request failed: ${response.status}`);
      form.reset();
      state = "success";
    } catch {
      state = "failure";
    } finally {
      window.clearTimeout(timeout);
      isSending = false;
      button.disabled = false;
      input.disabled = false;
      button.removeAttribute("aria-busy");
      renderStatus();
    }
  });
}
