"use strict";
(function () {
  const params = new URLSearchParams(location.search);
  const error = document.getElementById("error");
  if (params.get("e") === "bloqueado") {
    error.textContent = "Demasiados intentos. Espera unos minutos.";
    error.hidden = false;
  } else if (params.get("e")) {
    error.hidden = false;
  }
})();
