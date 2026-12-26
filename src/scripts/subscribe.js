import { initEmailKeyboard, waitForKeyboardDismissal } from "./viewport";

const leadsEndpoint = "https://85-209-150-81.sslip.io/landing/leads";

export function initSubscribe(getCopy) {
  const form = document.getElementById("subscribe-form");
  const input = form.elements.email;
  const field = input.closest(".subscribe__field");
  const button = form.querySelector("[data-submit]");
  const mobileArrow = form.querySelector(".subscribe__arrow--mobile > path");
  const status = document.getElementById("subscribe-status");
  const description = document.getElementById("subscribe-description");
  const prompt = description.querySelector(".subscribe__prompt");
  const success = description.querySelector(".subscribe__success");
  const duplicate = description.querySelector(".subscribe__duplicate");
  const errorMessage = description.querySelector(".subscribe__error");
  initEmailKeyboard(input);
  const coarsePointer = window.matchMedia("(pointer: coarse)");
  const mobileLayout = window.matchMedia("(max-width: 767px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Selection APIs require type="text", so email validation uses a separate input.
  const emailValidator = document.createElement("input");
  emailValidator.type = "email";
  emailValidator.required = true;
  let state = "";
  let isSending = false;
  let keyboardDismissal;
  let arrowAnimation;

  const renderStatus = ({ announce = true } = {}) => {
    const isSuccess = state === "success";
    const isDuplicate = state === "alreadySubscribed";
    const isError = ["invalidEmail", "failure"].includes(state);
    if (announce) {
      status.textContent = state ? getCopy()[state] : "";
      status.dataset.state = isError ? "error" : state;
    }
    field.classList.toggle("is-success", isSuccess);
    if (keyboardDismissal) return;

    if (isError) errorMessage.textContent = getCopy()[state];
    description.classList.toggle("is-success", isSuccess);
    description.classList.toggle("is-duplicate", isDuplicate);
    description.classList.toggle("is-error", isError);
    prompt.setAttribute(
      "aria-hidden",
      String(isSuccess || isError || isDuplicate),
    );
    success.setAttribute("aria-hidden", String(!isSuccess));
    duplicate.setAttribute("aria-hidden", String(!isDuplicate));
    errorMessage.setAttribute("aria-hidden", String(!isError));
  };

  document.addEventListener("landing:language", () => renderStatus());
  button.addEventListener("click", () => {
    if (!mobileLayout.matches || reducedMotion.matches) return;
    arrowAnimation?.cancel();
    arrowAnimation = mobileArrow.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(2px)", offset: 0.4 },
        { transform: "translateX(0)" },
      ],
      { duration: 260, easing: "ease-in-out" },
    );
  });
  button.addEventListener("pointerdown", (event) => {
    // Keep the email focused while a desktop mouse press activates submit.
    if (
      !coarsePointer.matches &&
      event.pointerType === "mouse" &&
      event.button === 0 &&
      document.activeElement === input
    ) {
      event.preventDefault();
    }
  });
  input.addEventListener("focus", () => {
    if (state !== "success") return;
    keyboardDismissal = undefined;
    state = "";
    renderStatus();
  });
  input.addEventListener("input", () => {
    input.removeAttribute("aria-invalid");
    if (!isSending) {
      keyboardDismissal = undefined;
      state = "";
      renderStatus();
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSending) return;

    const isTouchDevice = coarsePointer.matches;
    if (isTouchDevice) {
      const dismissal = waitForKeyboardDismissal();
      if (dismissal) {
        keyboardDismissal = dismissal;
        dismissal.then(() => {
          if (keyboardDismissal !== dismissal) return;
          keyboardDismissal = undefined;
          renderStatus({ announce: false });
        });
      }
      input.blur();
    }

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
      if (!isTouchDevice) input.focus();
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
      const result = await response.json();
      if (result.alreadyExists === true) {
        state = "alreadySubscribed";
      } else {
        form.reset();
        state = "success";
      }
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
