// Injection des scripts des régies publicitaires externes (AdSense, réseaux script/VAST web…)
// Les réseaux exigeant un SDK natif (AdMob/Unity/TikTok/AppLovin natifs) sont configurés
// au back-office mais nécessitent un plugin natif côté Android : seuls les slots "script"
// et les scripts globaux (header/footer) sont injectés ici dans la WebView.
const injectedKeys = new Set<string>();

function injectHtmlScripts(html: string, key: string): void {
  if (!html || injectedKeys.has(key)) return;
  injectedKeys.add(key);
  try {
    const parsed = new DOMParser().parseFromString(String(html), 'text/html');
    let injectedAny = false;
    parsed.querySelectorAll('script').forEach((s) => {
      const el = document.createElement('script');
      const src = s.getAttribute('src');
      if (src) {
        el.src = src;
        const type = s.getAttribute('type');
        if (type) el.type = type;
      } else if (s.textContent) {
        el.textContent = s.textContent;
      } else {
        return;
      }
      el.async = true;
      document.head.appendChild(el);
      injectedAny = true;
    });
    // HTML sans script (iframe/div de bannière) : conteneur dédié, masqué mais chargé.
    if (!injectedAny && parsed.body && parsed.body.childNodes.length > 0) {
      const holder = document.createElement('div');
      holder.setAttribute('data-koda-ad-slot', key);
      holder.style.display = 'none';
      holder.innerHTML = String(html);
      document.body.appendChild(holder);
    }
  } catch {}
}

export function injectAdNetworkScripts(config: any): void {
  try {
    if (!config) return;
    const slots = Array.isArray(config.adNetworks) ? config.adNetworks : [];
    for (const slot of slots) {
      if (!slot || slot.enabled === false) continue;
      if (slot.scriptHtml && String(slot.scriptHtml).trim()) {
        injectHtmlScripts(String(slot.scriptHtml), `slot_${slot.id || slot.name || 'network'}`);
      }
    }
    const custom = config.customScripts || {};
    if (custom.headerScript) injectHtmlScripts(String(custom.headerScript), 'custom_header');
    if (custom.footerScript) injectHtmlScripts(String(custom.footerScript), 'custom_footer');

    // Monetag script (Mainstream uniquement) si configuré dans Stratégie Pro
    const monetagScript = config.proStrategy?.monetag?.enabled
      ? String(config.proStrategy?.monetag?.scriptHtml || '').trim()
      : '';
    if (monetagScript) {
      injectHtmlScripts(monetagScript, 'pro_monetag_script');
    }
  } catch {}
}
