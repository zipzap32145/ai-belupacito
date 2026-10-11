(() => {
  const configuredBaseUrl = typeof window.BELUPACITO_API_BASE_URL === "string"
    ? window.BELUPACITO_API_BASE_URL.trim().replace(/\/+$/, "")
    : "";

  window.BelupacitoApiConfig = Object.freeze({
    url(path) {
      if (!path.startsWith("/api/")) {
        throw new TypeError("API paths must start with /api/.");
      }
      return `${configuredBaseUrl}${path}`;
    },
  });
})();
