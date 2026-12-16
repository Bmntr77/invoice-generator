export const THEME_KEY = "bimo-invoice:theme";

/**
 * Runs in <head> before the page paints so a dark-mode user never sees a
 * white flash. Kept as a string because it is inlined into the HTML.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_KEY}");var d=p==="dark"||((p!=="light")&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
