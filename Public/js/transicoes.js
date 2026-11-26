document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("a[href]").forEach((link) => {
    const href = link.getAttribute("href");

    // Ignora âncoras (#), links externos, novas abas ou downloads
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:") ||
      link.target === "_blank" ||
      link.origin !== window.location.origin
    ) {
      return;
    }

    link.addEventListener("click", (e) => {
      // Permite abrir em nova aba com Ctrl+Click ou botão do meio
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;

      e.preventDefault();
      document.body.classList.add("page-exit");

      setTimeout(() => {
        window.location.href = href;
      }, 180);
    });
  });
});

// Garante que a página não fique invisível ao usar o botão "Voltar" do navegador
window.addEventListener("pageshow", (e) => {
  if (e.persisted) {
    document.body.classList.remove("page-exit");
  }
});