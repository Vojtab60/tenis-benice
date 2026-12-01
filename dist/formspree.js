export async function submitFormspree(form, data) {
  let response;
  try {
    response = await fetch(form.action, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: data
    });
  } catch (error) {
    console.warn("Formspree: odpověď se nepodařilo načíst.", error);
    return "unconfirmed";
  }

  if (!response.ok) {
    console.warn("Formspree: požadavek vrácen se stavem", response.status);
    return "error";
  }

  const contentType = response.headers.get("content-type") || "";
  if (response.redirected || contentType.includes("text/html")) {
    console.warn("Formspree: neočekávaná odpověď.", response.status);
    return "unconfirmed";
  }

  // Formspree confirms an AJAX submission with a successful HTTP status.
  form.dispatchEvent(new Event("inquiry:success", { bubbles: true }));
  return "success";
}
