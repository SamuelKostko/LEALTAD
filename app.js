window.walletState = {
  activeMerchantId: null,
  allTransactions: [],
  filterActivity: null
};

window.formatPts = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return String(Math.round(n * 100) / 100);
};

const escapeHtml = (str) => String(str ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").then(reg => {
      // Standard Service Worker update logic: refresh UI if a new worker is installed
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            // Guard against reload loops if the browser keeps detecting an update.
            try {
              const key = 'wallet.swAutoReloaded';
              if (sessionStorage.getItem(key) === '1') return;
              sessionStorage.setItem(key, '1');
            } catch {
              // Ignore storage errors.
            }
            console.log("PWA: Nueva versión detectada, recargando...");
            window.location.reload();
          }
        });
      });
    }).catch(() => { });
  });
}
(() => {
  const setAppHeightVar = () => {
    document.documentElement.style.setProperty("--app-height", `${window.innerHeight}px`);
  };
  setAppHeightVar();
  window.addEventListener("resize", setAppHeightVar);
  window.addEventListener("orientationchange", setAppHeightVar);
})();
(() => {
  const banner = document.getElementById("installBanner");
  const btn = document.getElementById("installBannerBtn");
  const closeBtn = document.getElementById("installBannerClose");
  const desc = document.getElementById("installBannerDesc");
  if (!banner || !btn || !closeBtn || !desc) return;

  const BANNER_CLOSED_KEY = "wallet.installBannerClosed";
  
  const isStandalone = () => {
    return (typeof navigator.standalone === "boolean" && navigator.standalone) ||
      (window.matchMedia && (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: minimal-ui)").matches ||
        window.matchMedia("(display-mode: fullscreen)").matches
      ));
  };

  if (isStandalone()) {
    console.log("PWA: Ya est\xE1 en modo standalone.");
    return;
  }

  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const isInApp = () => {
    const ua = navigator.userAgent || "";
    return /FBAN|FBAV|Instagram|Gmail|GSA|Outlook|Messenger|YaBrowser/i.test(ua);
  };

  const showBanner = () => {
    if (localStorage.getItem(BANNER_CLOSED_KEY) === "1") {
      console.log("PWA: El banner est\xE1 bloqueado por el usuario (localStorage).");
      return; 
    }
    setTimeout(() => {
      banner.classList.add("installBanner--show");
      banner.setAttribute("aria-hidden", "false");
    }, 400);
  };

  const hideBanner = () => {
    banner.classList.remove("installBanner--show");
    banner.setAttribute("aria-hidden", "true");
    try { localStorage.setItem(BANNER_CLOSED_KEY, "1"); } catch (e) { }
  };

  closeBtn.addEventListener("click", hideBanner);

  let promptFired = false;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    console.log("PWA: Evento beforeinstallprompt detectado.");
    promptFired = true;
    window.deferredInstallPrompt = e;

    btn.textContent = "Instalar";
    desc.textContent = "Acceso r\xE1pido y mejor experiencia.";
    btn.onclick = async () => {
      hideBanner();
      if (!window.deferredInstallPrompt) return;
      try {
        window.deferredInstallPrompt.prompt();
        await window.deferredInstallPrompt.userChoice;
      } catch (err) { }
      window.deferredInstallPrompt = null;
    };
    showBanner();
  });

  // Failsafe: Si en 4s no ha saltado el prompt automático y es móvil, mostrar instrucciones
  setTimeout(() => {
    const ios = isIOS();
    const inApp = isInApp();
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    
    console.log("PWA Debug:", { mobile, ios, inApp, promptFired });

    if (promptFired || isStandalone()) return;
    if (!mobile) return;

    if (inApp) {
      console.log("PWA: Navegador interno detectado.");
      if (ios) {
        desc.textContent = "Para instalar, toca el icono de br\xFAjula o compartir y elige 'Abrir en Safari'.";
      } else {
        desc.textContent = "Para instalar, toca los tres puntos y elige 'Abrir en Chrome' o 'Navegador'.";
      }
    } else if (ios) {
      console.log("PWA: iOS detectado.");
      const tutorial = document.getElementById("installBannerTutorial");
      if (tutorial) tutorial.hidden = false;
      desc.textContent = "Toca Compartir y luego 'A\xF1adir a la pantalla de inicio'.";
    } else {
      console.log("PWA: Android/Otro detectado (Manual).");
      desc.textContent = "Toca el men\xFA del navegador y selecciona 'Instalar App' o 'A\xF1adir a inicio'.";
    }
    
    btn.textContent = "Entendido";
    btn.onclick = hideBanner;
    showBanner();
  }, 4000);

  // Botón persistente en el menú de perfil
  const profileBtn = document.getElementById("profileInstallBtn");
  if (profileBtn) {
    profileBtn.hidden = false;
    profileBtn.onclick = () => {
      // Cerrar el menú de perfil
      const menu = document.getElementById("profileMenu");
      if (menu) {
        menu.classList.remove("profileMenu--active");
        menu.setAttribute("aria-hidden", "true");
        const profileTrigger = document.getElementById("profileButton");
        if (profileTrigger) profileTrigger.setAttribute("aria-expanded", "false");
      }

      // Olvidar que el banner se cerró para forzar su aparición
      localStorage.removeItem(BANNER_CLOSED_KEY);

      // Si hay un prompt nativo pendiente, lo usamos
      if (promptFired && window.deferredInstallPrompt) {
        btn.click(); 
      } else {
        // Si no, mostramos el banner con instrucciones manuales
        showBanner();
      }
    };
  }
})();
const qrButton = document.getElementById("qrButton");
if (qrButton) {
  const pulse = () => {
    qrButton.classList.remove("is-glowing");
    void qrButton.offsetWidth;
    qrButton.classList.add("is-glowing");
    window.setTimeout(() => qrButton.classList.remove("is-glowing"), 320);
  };
  qrButton.addEventListener("click", pulse);
  qrButton.addEventListener("touchend", pulse, { passive: true });
}
(() => {
  const card = document.getElementById("clientCard");
  if (!card) return;
  const details = document.getElementById("cardDetails");
  const pointsEl = document.getElementById("points");
  const pointsCashEl = document.getElementById("pointsCash");
  const balanceEl = document.getElementById("clientBalance");
  const clientBalanceCashEl = document.getElementById("clientBalanceCash");
  const nameEl = document.getElementById("clientName");
  const idEl = document.getElementById("clientId");
  const greetingNameEl = document.getElementById("greetingName");
  const avatarInitialsEl = document.getElementById("avatarInitials");
  const updatedEl = document.getElementById("cardUpdated");
  const floatingPointsEl = document.getElementById("floatingPoints");
  const getTokenFromUrl = () => {
    try {
      const url = new URL(window.location.href);
      const qp = (url.searchParams.get("token") || url.searchParams.get("t") || "").trim();
      if (qp) return qp;
      const path = url.pathname || "";
      if (path.startsWith("/card/")) {
        return decodeURIComponent(path.slice("/card/".length)).trim();
      }
    } catch {
    }
    return "";
  };
  const getGreetingNameFromFullName = (fullName) => {
    const parts = String(fullName != null ? fullName : "").trim().split(/\s+/).filter(Boolean);
    return parts[0] || "";
  };
  const getInitialsFromFullName = (fullName) => {
    const parts = String(fullName != null ? fullName : "").trim().split(/\s+/).filter(Boolean);
    const letters = parts.slice(0, 2).map((p) => p[0]).join("");
    return letters.toUpperCase() || "";
  };
  const setUpdatedText = (updatedAtIso) => {
    if (!updatedEl) return;
    if (!updatedAtIso) {
      updatedEl.textContent = "Actualizado";
      return;
    }
    const d = new Date(updatedAtIso);
    if (Number.isNaN(d.getTime())) {
      updatedEl.textContent = "Actualizado";
      return;
    }
    const now = /* @__PURE__ */ new Date();
    const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) {
      updatedEl.textContent = "Actualizado hoy";
      return;
    }
    const dateStr = d.toLocaleDateString("es-VE", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    updatedEl.textContent = `Actualizado ${dateStr}`;
  };
  const setPoints = (value) => {
    const n = Number(value);
    if (!pointsEl) return;
    if (!Number.isFinite(n)) return;
    pointsEl.textContent = formatPts(n);
    if (floatingPointsEl) floatingPointsEl.textContent = formatPts(n);
    if (pointsCashEl) pointsCashEl.textContent = `\u2248 ${formatPts(n / 100)} $`;
  };
  const loadCardData = window.loadCardData = async () => {
    const token = getTokenFromUrl();
    if (!token) {
      setTimeout(() => document.body.classList.add("is-ready"), 2e3);
      return;
    }
    try {
      const res = await fetch(
        `/api/card?token=${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        if (nameEl) nameEl.textContent = "Tarjeta no v\xE1lida";
        if (greetingNameEl) greetingNameEl.textContent = "Usuario";
        document.body.classList.add("is-ready");
        return;
      }
      const data = await res.json();
      if (data && typeof data === "object") {
        if (nameEl && typeof data.name === "string") nameEl.textContent = data.name;
        if (idEl && typeof data.cedula === "string") idEl.textContent = data.cedula;
        if (typeof data.balance !== "undefined") setPoints(data.balance);
        syncBalance();
        if (greetingNameEl && typeof data.name === "string") {
          const greetingName = getGreetingNameFromFullName(data.name);
          if (greetingName) greetingNameEl.textContent = greetingName;
        }
        if (avatarInitialsEl && typeof data.name === "string") {
          const initials = getInitialsFromFullName(data.name);
          if (initials) avatarInitialsEl.textContent = initials;
        }
        if (typeof data.updatedAt === "string") setUpdatedText(data.updatedAt);
        
        // Render merchant-specific cards into the main carousel track
        const track = document.getElementById("cardsCarouselTrack");
        const hint = document.getElementById("cardsCarouselHint");
        if (track) {
          // Remove previous dynamic merchant slides
          const prevSlides = track.querySelectorAll(".cardsCarousel__slide--merchant");
          prevSlides.forEach(s => s.remove());

          const balances = Array.isArray(data.merchantBalances) ? data.merchantBalances : [];

          balances.forEach(m => {
            // --- Slide wrapper ---
            const slide = document.createElement("div");
            slide.className = "cardsCarousel__slide cardsCarousel__slide--merchant";
            slide.dataset.merchantId = m.merchantId;

            // --- Merchant name label above the card ---
            const label = document.createElement("div");
            label.className = "cardsCarousel__merchantLabel";
            label.textContent = m.name;
            slide.appendChild(label);

            // --- Card: same artwork as the client card ---
            const mCard = document.createElement("section");
            mCard.className = "card card--merchant";
            mCard.setAttribute("aria-label", `Tarjeta de puntos – ${m.name}`);
            mCard.innerHTML = `
              <img class="card__art" src="/images/card-cliente.png" alt="Tarjeta de puntos" draggable="false" />
              <div class="card__floatingPoints">
                <div class="card__floatingLabel">Ptos.</div>
                <div class="floatingPoints">${formatPts(m.balance)}</div>
              </div>
            `;

            slide.appendChild(mCard);
            track.appendChild(slide);
          });

          // Show or hide the swipe hint
          if (hint) hint.hidden = balances.length === 0;

          // Scroll snap detection — reads merchantId from the slide wrapper
          let scrollTimeout;
          track.addEventListener("scroll", () => {
            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(() => {
              const slides = track.querySelectorAll(".cardsCarousel__slide");
              if (!slides.length) return;

              let closestSlide = null;
              let minDistance = Infinity;

              slides.forEach(slide => {
                const slideCenter = slide.getBoundingClientRect().left + slide.offsetWidth / 2;
                const trackCenter = track.getBoundingClientRect().left + track.offsetWidth / 2;
                const distance = Math.abs(slideCenter - trackCenter);
                if (distance < minDistance) {
                  minDistance = distance;
                  closestSlide = slide;
                }
              });

              if (closestSlide) {
                const merchantId = closestSlide.dataset.merchantId || null;
                if (window.walletState.activeMerchantId !== merchantId) {
                  window.walletState.activeMerchantId = merchantId;
                  if (typeof window.walletState.filterActivity === "function") {
                    window.walletState.filterActivity();
                  }
                }
              }
            }, 80);
          });

          // Prevent the parent vertical scroll from stealing horizontal swipe gestures
          let touchStartX = 0;
          let touchStartY = 0;
          const contentEl = track.closest(".content");

          track.addEventListener("touchstart", (e) => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
          }, { passive: true });

          track.addEventListener("touchmove", (e) => {
            const dx = Math.abs(e.touches[0].clientX - touchStartX);
            const dy = Math.abs(e.touches[0].clientY - touchStartY);
            // If gesture is more horizontal than vertical, lock parent scroll
            if (dx > dy && dx > 6) {
              if (contentEl) contentEl.style.overflowY = "hidden";
            }
          }, { passive: true });

          track.addEventListener("touchend", () => {
            if (contentEl) contentEl.style.overflowY = "";
          }, { passive: true });
        }

        const showPromoModal = async () => {
          const promoModal = document.getElementById("promoModal");
          const promoImg = document.getElementById("promoModalImage");
          if (!promoModal || !promoImg) return;

          try {
            const res = await fetch('/api/popup-config');
            const config = await res.json().catch(() => ({ type: 'none' }));

            if (config.type === 'none' || !config.type) return;

            let chosenImg = null;
            let onImageClick = null;

            if (config.type === 'custom_image' && config.imageUrl) {
              chosenImg = config.imageUrl;
            } else if (config.type === 'promotion' && config.promotionId) {
              // The backend now returns the image directly in config.imageUrl and the full promo in config.promotion
              if (config.imageUrl) {
                chosenImg = config.imageUrl;
                if (config.promotion) {
                  onImageClick = () => {
                    hidePromo();
                    if (typeof window.openPromoDetailsModal === 'function') {
                      window.openPromoDetailsModal(config.promotion);
                    }
                  };
                }
              }
            }

            if (!chosenImg) return;

            promoImg.src = chosenImg;
            promoImg.onclick = onImageClick ? onImageClick : null;
            promoImg.style.cursor = onImageClick ? 'pointer' : 'default';

            setTimeout(() => {
              promoModal.classList.add("promoModal--active");
              promoModal.setAttribute("aria-hidden", "false");
            }, 800);

            const hidePromo = () => {
              promoModal.classList.remove("promoModal--active");
              promoModal.setAttribute("aria-hidden", "true");
            };

            const closeBtn = document.getElementById("promoModalCloseBtn");
            if (closeBtn) closeBtn.onclick = hidePromo;

            const backdrop = document.getElementById("promoModalBackdrop");
            if (backdrop) backdrop.onclick = hidePromo;

          } catch (err) {
            console.error('Error loading popup config', err);
          }
        };

        const runFirstOpenFlow = () => {
          if (data.isFirstOpen) {
            const firstModal = document.getElementById("firstOpenModal");
            if (firstModal) {
              firstModal.classList.add("firstOpenModal--active");
              firstModal.setAttribute("aria-hidden", "false");
  
              const hideFirstModal = () => {
                firstModal.classList.remove("firstOpenModal--active");
                firstModal.setAttribute("aria-hidden", "true");
              };
  
              const triggerPromoAfterFirstModal = () => {
                hideFirstModal();
                showPromoModal();
              };
  
              const installBtn = document.getElementById("firstOpenInstallBtn");
              if (installBtn) {
                installBtn.onclick = async () => {
                  try {
                    const prompt = window.deferredInstallPrompt;
                    if (prompt && typeof prompt.prompt === "function") {
                      prompt.prompt();
                      try {
                        await prompt.userChoice;
                      } catch {
                      }
                      window.deferredInstallPrompt = null;
                      triggerPromoAfterFirstModal();
                      return;
                    }
  
                    // Fallback: mostrar el banner de instalación (con instrucciones según el navegador)
                    const banner = document.getElementById("installBanner");
                    if (banner) {
                      banner.classList.add("installBanner--show");
                      banner.setAttribute("aria-hidden", "false");
                    }
                    triggerPromoAfterFirstModal();
                  } catch {
                    triggerPromoAfterFirstModal();
                  }
                };
              }
              
              const btnClose = document.getElementById("firstOpenCloseBtn");
              if (btnClose) {
                btnClose.onclick = () => {
                  triggerPromoAfterFirstModal();
                };
              }
            } else {
              showPromoModal();
            }
          } else {
            showPromoModal();
          }
        };

          // Control del Modal de Teléfono
          if (data.telefono && document.getElementById("phoneModalInput")) {
            document.getElementById("phoneModalInput").value = data.telefono;
          }
          
          if (!data.telefono) {
          const phoneModal = document.getElementById("phoneModal");
          if (phoneModal) {
            setTimeout(() => {
              phoneModal.classList.add("firstOpenModal--active");
              phoneModal.setAttribute("aria-hidden", "false");
            }, 100);

            const saveBtn = document.getElementById("phoneModalSaveBtn");
            const input = document.getElementById("phoneModalInput");

            if (saveBtn && input) {
              saveBtn.onclick = async () => {
                const tel = input.value.trim();
                if (tel.length < 10) {
                  alert("Por favor ingresa un número de teléfono válido.");
                  return;
                }

                if (!confirm(`Confirma tu número: ${tel}`)) {
                  return;
                }
                
                saveBtn.disabled = true;
                saveBtn.textContent = "Guardando...";

                try {
                  const res = await fetch("/api/client/update-phone", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ token: data.token, telefono: tel })
                  });
                  if (!res.ok) throw new Error("Error al guardar");
                  
                  phoneModal.classList.remove("firstOpenModal--active");
                  phoneModal.setAttribute("aria-hidden", "true");
                  setTimeout(() => {
                    runFirstOpenFlow();
                  }, 300);
                } catch (err) {
                  alert("Error al guardar el teléfono. Intenta nuevamente.");
                  saveBtn.disabled = false;
                  saveBtn.textContent = "Guardar Teléfono";
                }
              };
            }
          } else {
            runFirstOpenFlow();
          }
        } else {
          runFirstOpenFlow();
        }

        // Control de Primera Vez Completado
      }
    } catch {
    } finally {
      setTimeout(() => document.body.classList.add("is-ready"), 2e3);
    }
  };
  let autoCloseTimer = null;
  const setExpanded = (expanded) => {
    if (autoCloseTimer) {
      window.clearTimeout(autoCloseTimer);
      autoCloseTimer = null;
    }
    card.classList.toggle("is-details", expanded);
    card.setAttribute("aria-expanded", expanded ? "true" : "false");
    if (details) details.setAttribute("aria-hidden", expanded ? "false" : "true");
    if (expanded) {
      autoCloseTimer = window.setTimeout(() => {
        setExpanded(false);
      }, 5e3);
    }
  };
  const syncBalance = () => {
    var _a;
    if (!balanceEl) return;
    const raw = (_a = pointsEl == null ? void 0 : pointsEl.textContent) != null ? _a : "0";
    const val = raw.replace(/\s+/g, "").trim() || "0";
    balanceEl.textContent = val;
    if (clientBalanceCashEl) {
      const n = Number(val);
      clientBalanceCashEl.textContent = `\u2248 ${formatPts(Number.isFinite(n) ? n / 100 : 0)} $`;
    }
  };
  const initialToken = getTokenFromUrl();
  if (initialToken) {
    if (nameEl) nameEl.textContent = "Cargando...";
    if (idEl) idEl.textContent = "\u2014";
    if (greetingNameEl) greetingNameEl.textContent = "...";
    if (avatarInitialsEl) avatarInitialsEl.textContent = "...";
    if (updatedEl) updatedEl.textContent = "Actualizando...";
    setPoints(0);
  } else {
    document.body.classList.add("mode-admin");
    card.hidden = true;
    const activity = document.querySelector(".activity");
    if (activity) activity.hidden = true;
    const cta = document.querySelector(".cta");
    if (cta) cta.hidden = true;
    const profileButton = document.getElementById("profileButton");
    if (profileButton) profileButton.hidden = true;

    const dash = document.getElementById("adminDash");
    const goQrBtn = document.getElementById("adminHeaderGoQr");
    const logoutBtn = document.getElementById("adminHeaderLogout");
    const adminLogoutBtn = document.getElementById("adminLogout");
    const adminCreditPointsBtn = document.getElementById("adminCreditPointsBtn");
    const adminCreateCashierBtn = document.getElementById("adminCreateCashierBtn");
    const adminCreateMerchantBtn = document.getElementById("adminCreateMerchantBtn");
    const panelClientes = document.getElementById("aPanelClientes");
    const panelTx = document.getElementById("aPanelTx");
    const panelPendingPayments = document.getElementById("aPanelPendingPayments");
    const panelStats = document.getElementById("aPanelStats");
    
    const navClientes = document.getElementById("aNavClientes");
    const navTx = document.getElementById("aNavTx");
    const navPendingPayments = document.getElementById("aNavPendingPayments");
    const navStats = document.getElementById("aNavStats");
    
    const searchInput = document.getElementById("adminClientSearch");
    const dropdown = document.getElementById("adminSearchDropdown");
    const clientCard = document.getElementById("aClientCard");
    const clientAvatarEl = document.getElementById("aClientAvatar");
    const clientNameEl = document.getElementById("aClientName");
    const clientMetaEl = document.getElementById("aClientMeta");
    const clientBalanceEl = document.getElementById("aClientBalance");
    const clientClearBtn = document.getElementById("aClientClear");
    const clientEditBtn = document.getElementById("adminClientEditBtn");
    const clientResendBtn = document.getElementById("adminClientResendBtn");
    const clientDeleteBtn = document.getElementById("adminClientDeleteBtn");
    const clientsResult = document.getElementById("adminClientsResult");
    const clientsRefresh = document.getElementById("adminClientsRefresh");
    const topClientsList = document.getElementById("adminTopClientsList");
    const cardTxSection = document.getElementById("adminRootCardTx");
    const cardTxHint = document.getElementById("adminCardTxHint");
    const cardTxList = document.getElementById("adminCardTxList");
    const cardTxResult = document.getElementById("adminCardTxResult");
    const adminCardTxLoadMore = document.getElementById("adminCardTxLoadMore");
    const txRefresh = document.getElementById("adminTxRefresh");
    const txList = document.getElementById("adminTxList");
    const txResult = document.getElementById("adminTxResult");
    const adminTxLoadMore = document.getElementById("adminTxLoadMore");
    
    const pendingPaymentsRefresh = document.getElementById("adminPendingPaymentsRefresh");
    const pendingPaymentsList = document.getElementById("adminPendingPaymentsList");
    const pendingPaymentsResult = document.getElementById("adminPendingPaymentsResult");
    
    const panelCajeros = document.getElementById("aPanelCajeros");
    const navCajeros = document.getElementById("aNavCajeros");
    const cajerosList = document.getElementById("adminCajerosList");
    const cajerosResult = document.getElementById("adminCajerosResult");
    const cajerosRefresh = document.getElementById("adminCajerosRefresh");
    const mobNavCajeros = document.getElementById("aMobNavCajeros");
    const panelComercios = document.getElementById("aPanelComercios");
    const navComercios = document.getElementById("aNavComercios");
    const merchantsList = document.getElementById("adminMerchantsList");
    const merchantsResult = document.getElementById("adminMerchantsResult");
    const merchantsRefresh = document.getElementById("adminMerchantsRefresh");
    const mobNavComercios = document.getElementById("aMobNavComercios");
    const panelSedes = document.getElementById("aPanelSedes");
    const navSedes = document.getElementById("aNavSedes");
    const mobNavSedes = document.getElementById("aMobNavSedes");
    const sedesList = document.getElementById("adminSedesList");
    const sedesResult = document.getElementById("adminSedesResult");
    const sedesRefresh = document.getElementById("adminSedesRefresh");
    
    // Reports Panel DOM elements
    const panelReportes = document.getElementById("aPanelReportes");
    const navReportes = document.getElementById("aNavReportes");
    const mobNavReportes = document.getElementById("aMobNavReportes");
    const panelReferidos = document.getElementById("secReferidos");
    const navReferidos = document.getElementById("aNavReferidos");
    const mobNavReferidos = document.getElementById("aMobNavReferidos");
    const panelMarketing = document.getElementById("secMarketing");
    const navMarketing = document.getElementById("aNavMarketing");
    const panelStartup = document.getElementById("aPanelStartup");
    const navStartup = document.getElementById("aNavStartup");
    const panelCreditPoints = document.getElementById("aPanelCreditPoints");
    const navCreditPoints = document.getElementById("aNavCreditPoints");
    const panelAdmins = document.getElementById("aPanelAdmins");
    const navAdmins = document.getElementById("aNavAdmins");
    const panelAuditoria = document.getElementById("aPanelAuditoria");
    const navAuditoria = document.getElementById("aNavAuditoria");
    

    const reportRefresh = document.getElementById("adminReportRefresh");
    const reportDateInput = document.getElementById("adminReportDate");
    const reportSendEmailBtn = document.getElementById("adminReportSendEmailBtn");
    const reportPrintBtn = document.getElementById("adminReportPrintBtn");
    const reportActionStatus = document.getElementById("adminReportActionStatus");
    const reportPeriodLabel = document.getElementById("adminReportPeriodLabel");
    const repNewClientsVal = document.getElementById("repNewClientsVal");
    const repCreditedVal = document.getElementById("repCreditedVal");
    const repRedeemedVal = document.getElementById("repRedeemedVal");
    const repBalanceVal = document.getElementById("repBalanceVal");
    const repTotalClientsHistorical = document.getElementById("repTotalClientsHistorical");
    const reportSedesTableBody = document.getElementById("adminReportSedesTableBody");
    const reportConfigForm     = document.getElementById("adminReportConfigForm");
    const reportEmailInput      = document.getElementById("adminReportEmailInput");
    const reportAddEmailBtn     = document.getElementById("adminReportAddEmailBtn");
    const reportEmailsList      = document.getElementById("adminReportEmailsList");
    const reportConfigResult    = document.getElementById("adminReportConfigResult");
    const reportScheduleEnabled    = document.getElementById("adminReportScheduleEnabled");
    const reportScheduleTime       = document.getElementById("adminReportScheduleTime");
    const reportSchedulePeriod     = document.getElementById("adminReportSchedulePeriod");
    const reportScheduleTimeGroup  = document.getElementById("adminReportScheduleTimeGroup");
    const reportSchedulePeriodGroup = document.getElementById("adminReportSchedulePeriodGroup");

    // ── Email list state ─────────────────────────────────────────────────────
    let configuredReportEmails = [];
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const renderConfiguredEmails = () => {
      if (!reportEmailsList) return;
      if (configuredReportEmails.length === 0) {
        reportEmailsList.innerHTML = `
          <div style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:rgba(255,255,255,0.03);border:1px dashed rgba(255,255,255,0.1);border-radius:8px;">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="2"><path d="M4 4h16v16H4z" stroke="none"/><path d="M22 6l-10 7L2 6"/><polyline points="2,6 2,20 22,20 22,6"/></svg>
            <span style="font-size:13px;color:rgba(255,255,255,0.3);font-style:italic;">No hay destinatarios configurados aún.</span>
          </div>`;
        return;
      }
      reportEmailsList.innerHTML = configuredReportEmails.map((email, i) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;
          background:rgba(6,182,212,0.06);border:1px solid rgba(6,182,212,0.2);
          border-radius:8px;padding:9px 12px;transition:background 0.15s;"
          onmouseover="this.style.background='rgba(6,182,212,0.12)'"
          onmouseout="this.style.background='rgba(6,182,212,0.06)'">
          <div style="display:flex;align-items:center;gap:8px;overflow:hidden;">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#06b6d4" stroke-width="2" style="flex-shrink:0">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
              <polyline points="22,6 12,13 2,6"/>
            </svg>
            <span style="font-size:13px;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${email}">${email}</span>
          </div>
          <button type="button" onclick="window._removeReportEmail(${i})"
            title="Eliminar ${email}"
            style="flex-shrink:0;background:rgba(244,63,94,0.1);border:1px solid rgba(244,63,94,0.3);color:#f43f5e;
              width:26px;height:26px;border-radius:6px;cursor:pointer;font-size:15px;line-height:1;
              display:flex;align-items:center;justify-content:center;transition:background 0.15s,border-color 0.15s;"
            onmouseover="this.style.background='rgba(244,63,94,0.22)';this.style.borderColor='rgba(244,63,94,0.6)'"
            onmouseout="this.style.background='rgba(244,63,94,0.1)';this.style.borderColor='rgba(244,63,94,0.3)'">
            &times;
          </button>
        </div>`).join("");
    };

    window._removeReportEmail = (index) => {
      configuredReportEmails.splice(index, 1);
      renderConfiguredEmails();
    };

    const addReportEmail = () => {
      if (!reportEmailInput) return;
      const val = reportEmailInput.value.trim().toLowerCase();
      if (!emailRegex.test(val)) {
        reportEmailInput.style.borderColor = "rgba(244,63,94,0.7)";
        reportEmailInput.focus();
        setTimeout(() => { reportEmailInput.style.borderColor = "rgba(255,255,255,0.1)"; }, 1500);
        return;
      }
      if (configuredReportEmails.includes(val)) {
        reportEmailInput.style.borderColor = "rgba(251,191,36,0.7)";
        setTimeout(() => { reportEmailInput.style.borderColor = "rgba(255,255,255,0.1)"; }, 1500);
        reportEmailInput.select();
        return;
      }
      configuredReportEmails.push(val);
      reportEmailInput.value = "";
      renderConfiguredEmails();
    };

    const getVzlaTodayStr = () => {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Caracas',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      const parts = formatter.formatToParts(new Date());
      const d = {};
      parts.forEach(p => d[p.type] = p.value);
      return `${d.year}-${d.month}-${d.day}`;
    };

    let currentReportPeriod = "day";
    let currentReportDate = getVzlaTodayStr();
    let allCards = [];
    let selectedToken = "";
    let selectedBranch = "";
    let currentValidCode = null;
    let currentTxLimit = 10;
    let currentCardTxLimit = 10;
    const setText = (el, text) => {
      if (el) el.textContent = String(text != null ? text : "");
    };
    const setResult = (el, type, msg) => {
      if (!el) return;
      el.className = "aResult" + (type ? ` aResult--${type}` : "");
      el.textContent = msg;
    };
    const apiGet = async (path) => {
      const res = await fetch(path, { cache: "no-store", credentials: "include" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const err = new Error((data == null ? void 0 : data.error) || (data == null ? void 0 : data.message) || `Error (${res.status})`);
        err.status = res.status;
        throw err;
      }
      return data;
    };
    const formatTxDate = (tx) => {
      const iso = tx.processedAt || tx.createdAt || "";
      if (!iso) return "\u2014";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "\u2014";
      return d.toLocaleString("es-VE", { year: "2-digit", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    };
    const getTxBadgeInfo = (rawType) => {
      const t = String(rawType || "").toLowerCase();
      if (t.includes("canje") || t.includes("redeem") || t.includes("debit") || t.includes("retiro")) {
        return { cls: "aBadge--debit", sign: "-", label: rawType || "Canje" };
      }
      if (t.includes("compra") || t.includes("buy") || t.includes("bono") || t.includes("refer")) {
        return { cls: "aBadge--indigo", sign: "+", label: rawType || "Bono" };
      }
      return { cls: "aBadge--credit", sign: "+", label: rawType || "Crédito" };
    };

    const getTxStatusBadge = (rawStatus) => {
      const s = String(rawStatus || "").toLowerCase();
      if (s.includes("pend") || s.includes("wait")) return { cls: "aBadge--warn", label: rawStatus || "Pendiente" };
      if (s.includes("cancel") || s.includes("rechaz") || s.includes("fail") || s.includes("error")) return { cls: "aBadge--danger", label: rawStatus || "Cancelada" };
      return { cls: "aBadge--ok", label: rawStatus || "Completada" };
    };

    const renderTxTable = (container, txs, mode) => {
      if (!container) return;
      container.innerHTML = "";
      if (!txs.length) {
        const empty = document.createElement("div");
        empty.className = "aTxEmpty";
        empty.textContent = "Sin transacciones registradas";
        container.appendChild(empty);
        return;
      }
      const wrap = document.createElement("div");
      wrap.className = "aTxTable";
      const headLabels = mode === "card" ? ["Fecha", "Tipo", "Estado", "Pts", "Antes", "Despu\xE9s", "Sede", "Descripci\xF3n", "Acci\xF3n"] : ["Fecha", "Tipo", "Estado", "Pts", "Cliente", "Sede", "Descripci\xF3n", "Acci\xF3n"];
      const head = document.createElement("div");
      head.className = mode === "card" ? "aTxRow aTxRow--card aTxRow--head" : "aTxRow aTxRow--head";
      for (const lbl of headLabels) {
        const c = document.createElement("div");
        c.className = "aTxCell" + (lbl === "Acci\xF3n" ? " aTxCell--actions" : "");
        c.textContent = lbl;
        head.appendChild(c);
      }
      wrap.appendChild(head);
      for (const t of txs) {
        const row = document.createElement("div");
        row.className = mode === "card" ? "aTxRow aTxRow--card" : "aTxRow";
        const pts = Number.isFinite(Number(t.points)) ? Number(t.points) : 0;
        const before = Number.isFinite(Number(t.balanceBefore)) ? Number(t.balanceBefore) : null;
        const after = Number.isFinite(Number(t.balanceAfter)) ? Number(t.balanceAfter) : null;
        const typeInfo = getTxBadgeInfo(t.type);
        const statusInfo = getTxStatusBadge(t.status);

        const addCell = (label, text, cls) => {
          const c = document.createElement("div");
          c.className = "aTxCell" + (cls ? ` ${cls}` : "");
          c.setAttribute("data-label", label);
          c.textContent = text;
          row.appendChild(c);
        };
        const addBadgeCell = (label, badgeInfo) => {
          const c = document.createElement("div");
          c.className = "aTxCell";
          c.setAttribute("data-label", label);
          c.innerHTML = `<span class="aBadge ${badgeInfo.cls}">${escapeHtml(badgeInfo.label)}</span>`;
          row.appendChild(c);
        };

        addCell("Fecha", formatTxDate(t), "aTxCell--date");
        addBadgeCell("Tipo", typeInfo);
        addBadgeCell("Estado", statusInfo);

        const ptsCell = document.createElement("div");
        ptsCell.className = `aTxCell aTxCell--pts ${typeInfo.sign === "-" ? "aTxCell--ptsNeg" : "aTxCell--ptsPos"}`;
        ptsCell.setAttribute("data-label", "Pts");
        ptsCell.textContent = `${typeInfo.sign}${formatPts(Math.abs(pts))}`;
        row.appendChild(ptsCell);

        if (mode === "card") {
          addCell("Antes", before === null ? "\u2014" : formatPts(before));
          addCell("Despu\xE9s", after === null ? "\u2014" : formatPts(after));
        } else {
          addCell("Cliente", String((t == null ? void 0 : t.name) || (t == null ? void 0 : t.token) || "\u2014"), "aTxCell--strong");
        }
        addCell("Sede", String(t.branchName || "\u2014"));
        addCell("Descripci\xF3n", String(t.description || "\u2014"), "aTxCell--desc");

        const actionsCell = document.createElement("div");
        actionsCell.className = "aTxCell aTxCell--actions";
        const delBtn = document.createElement("button");
        delBtn.className = "aTxDelBtn";
        delBtn.textContent = "Eliminar";
        delBtn.onclick = (e) => {
          e.stopPropagation();
          doDeleteTransaction(t.id);
        };
        actionsCell.appendChild(delBtn);
        row.appendChild(actionsCell);

        wrap.appendChild(row);
      }
      container.appendChild(wrap);
    };
    const showDash = () => {
      if (dash) dash.hidden = false;
    };
    let currentAdminMe = { isSuperAdmin: true, permissions: [] };
    const hasPerm = (perm) => {
      if (!perm) return true;
      if (currentAdminMe?.isSuperAdmin) return true;
      return Array.isArray(currentAdminMe?.permissions) && currentAdminMe.permissions.includes(perm);
    };

    const PERM_LABELS = {
      clientes: "Clientes",
      transacciones: "Transacciones",
      metricas: "Información",
      pendientes: "Compras de Puntos",
      cajeros: "Cajeros",
      comercios: "Comercios",
      sedes: "Sedes",
      reportes: "Reportes",
      referidos: "Referidos",
      marketing: "Promotores",
      startup: "Inicio de App",
      qr: "Crear QR",
      credit_points: "Cargar Puntos"
    };

    const mobileDrawer = document.getElementById("aMobileDrawer");
    const mobileDrawerBackdrop = document.getElementById("aMobileDrawerBackdrop");
    const mobileDrawerClose = document.getElementById("aMobileDrawerClose");
    const mobNavMoreBtn = document.getElementById("aMobNavMoreBtn");

    const openMobileDrawer = () => {
      if (!mobileDrawer) return;
      mobileDrawer.classList.add("is-open");
      mobileDrawer.setAttribute("aria-hidden", "false");
      if (mobNavMoreBtn) mobNavMoreBtn.setAttribute("aria-expanded", "true");
    };
    const closeMobileDrawer = () => {
      if (!mobileDrawer) return;
      mobileDrawer.classList.remove("is-open");
      mobileDrawer.setAttribute("aria-hidden", "true");
      if (mobNavMoreBtn) mobNavMoreBtn.setAttribute("aria-expanded", "false");
    };
    if (mobNavMoreBtn) mobNavMoreBtn.addEventListener("click", openMobileDrawer);
    if (mobileDrawerBackdrop) mobileDrawerBackdrop.addEventListener("click", closeMobileDrawer);
    if (mobileDrawerClose) mobileDrawerClose.addEventListener("click", closeMobileDrawer);

    const switchPanel = (panel) => {
      if (panelClientes) panelClientes.hidden = panel !== "clientes";
      if (panelTx) panelTx.hidden = panel !== "transacciones";
      if (panelPendingPayments) panelPendingPayments.hidden = panel !== "pendientes";
      if (panelStats) panelStats.hidden = panel !== "metricas";
      if (panelCajeros) panelCajeros.hidden = panel !== "cajeros";
      if (panelComercios) panelComercios.hidden = panel !== "comercios";
      if (panelSedes) panelSedes.hidden = panel !== "sedes";
      if (panelReportes) panelReportes.hidden = panel !== "reportes";
      if (panelReferidos) panelReferidos.hidden = panel !== "referidos";
      if (panelMarketing) panelMarketing.hidden = panel !== "marketing";
      if (panelStartup) panelStartup.hidden = panel !== "startup";
      if (panelCreditPoints) panelCreditPoints.hidden = panel !== "credit_points";
      if (panelAdmins) panelAdmins.hidden = panel !== "admins";
      if (panelAuditoria) panelAuditoria.hidden = panel !== "auditoria";

      document.querySelectorAll(".aSidebar__navItem[data-panel], .aMobileDrawer__tile[data-panel]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-panel") === panel);
      });

      const bottomBarPanels = ["clientes", "transacciones", "metricas"];
      document.querySelectorAll(".aMobileNav__item[data-panel]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-panel") === panel);
      });
      if (mobNavMoreBtn) {
        mobNavMoreBtn.classList.toggle("is-active", !bottomBarPanels.includes(panel));
      }

      const main = document.querySelector(".aDash__main");
      if (main) main.scrollTop = 0;
    };

    const loadAdminsList = async () => {
      const listEl = document.getElementById("adminsList");
      const resEl = document.getElementById("adminsListResult");
      if (!listEl) return;
      if (resEl) resEl.textContent = "Cargando administradores...";
      try {
        const data = await apiGet("/api/admin/admins");
        if (resEl) resEl.textContent = "";
        const admins = Array.isArray(data?.admins) ? data.admins : [];
        if (!admins.length) {
          listEl.innerHTML = `<div class="aEmpty">Aún no has creado administradores secundarios. Haz clic en "+ Nuevo Administrador".</div>`;
          return;
        }
        listEl.innerHTML = "";
        admins.forEach((adm) => {
          const card = document.createElement("div");
          card.className = "aAdminCard";

          const perms = Array.isArray(adm.permissions) ? adm.permissions : [];
          const chipsHtml = perms.length
            ? perms.map((p) => `<span class="aPermChip">${escapeHtml(PERM_LABELS[p] || p)}</span>`).join("")
            : `<span style="font-size:12px; color:rgba(255,255,255,0.4);">Sin permisos asignados</span>`;

          card.innerHTML = `
            <div class="aAdminCard__top">
              <div>
                <div class="aAdminCard__name">
                  <span>${escapeHtml(adm.name || "Sin nombre")}</span>
                  <span class="aAdminCard__badge ${adm.active ? "aAdminCard__badge--active" : "aAdminCard__badge--inactive"}">
                    ${adm.active ? "Activo" : "Desactivado"}
                  </span>
                </div>
                <div class="aAdminCard__email">${escapeHtml(adm.email || "")}</div>
              </div>
              <div class="aAdminCard__actions">
                <button class="aBtn aBtn--ghost" type="button" data-adm-action="edit" style="padding:6px 12px; font-size:12px;">Editar</button>
                <button class="aBtn aBtn--ghost" type="button" data-adm-action="toggle" style="padding:6px 12px; font-size:12px;">${adm.active ? "Desactivar" : "Activar"}</button>
                <button class="aBtn aBtn--danger" type="button" data-adm-action="delete" style="padding:6px 12px; font-size:12px;">Eliminar</button>
              </div>
            </div>
            <div class="aAdminCard__perms">${chipsHtml}</div>
          `;

          card.querySelector('[data-adm-action="edit"]').addEventListener("click", () => {
            openAdminForm(adm);
          });
          card.querySelector('[data-adm-action="toggle"]').addEventListener("click", async () => {
            try {
              await apiSend("/api/admin/admins", "PUT", { id: adm.id, active: !adm.active });
              loadAdminsList();
            } catch (err) {
              if (resEl) resEl.textContent = err?.message || "Error al cambiar estado.";
            }
          });
          card.querySelector('[data-adm-action="delete"]').addEventListener("click", async () => {
            if (!window.confirm(`¿Eliminar al administrador "${adm.name}" (${adm.email})?`)) return;
            try {
              await apiSend("/api/admin/admins", "DELETE", { id: adm.id });
              loadAdminsList();
            } catch (err) {
              if (resEl) resEl.textContent = err?.message || "Error al eliminar.";
            }
          });

          listEl.appendChild(card);
        });
      } catch (err) {
        if (resEl) resEl.textContent = err?.message || "Error al cargar administradores.";
      }
    };

    const adminFormCard = document.getElementById("adminFormCard");
    const admFormId = document.getElementById("admFormId");
    const admFormTitle = document.getElementById("admFormTitle");
    const admFormName = document.getElementById("admFormName");
    const admFormEmail = document.getElementById("admFormEmail");
    const admFormPassword = document.getElementById("admFormPassword");
    const admFormPassHint = document.getElementById("admFormPassHint");
    const admFormActive = document.getElementById("admFormActive");
    const admFormResult = document.getElementById("admFormResult");

    const openAdminForm = (adm = null) => {
      if (!adminFormCard) return;
      adminFormCard.hidden = false;
      if (admFormResult) admFormResult.textContent = "";
      if (adm) {
        if (admFormId) admFormId.value = adm.id || "";
        if (admFormTitle) admFormTitle.textContent = `Editar: ${adm.name || adm.email}`;
        if (admFormName) admFormName.value = adm.name || "";
        if (admFormEmail) admFormEmail.value = adm.email || "";
        if (admFormPassword) admFormPassword.value = "";
        if (admFormPassHint) admFormPassHint.textContent = "(dejar vacío para mantener la actual)";
        if (admFormActive) admFormActive.checked = adm.active !== false;
        const perms = new Set(Array.isArray(adm.permissions) ? adm.permissions : []);
        document.querySelectorAll('input[name="admPerm"]').forEach((cb) => {
          cb.checked = perms.has(cb.value);
        });
      } else {
        if (admFormId) admFormId.value = "";
        if (admFormTitle) admFormTitle.textContent = "Nuevo Administrador";
        if (admFormName) admFormName.value = "";
        if (admFormEmail) admFormEmail.value = "";
        if (admFormPassword) admFormPassword.value = "";
        if (admFormPassHint) admFormPassHint.textContent = "";
        if (admFormActive) admFormActive.checked = true;
        document.querySelectorAll('input[name="admPerm"]').forEach((cb) => {
          cb.checked = false;
        });
      }
      adminFormCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };

    const closeAdminForm = () => {
      if (adminFormCard) adminFormCard.hidden = true;
    };

    const adminNewAdminBtn = document.getElementById("adminNewAdminBtn");
    const admFormCloseBtn = document.getElementById("admFormCloseBtn");
    const admFormCancelBtn = document.getElementById("admFormCancelBtn");
    const admFormSaveBtn = document.getElementById("admFormSaveBtn");
    const admPermSelectAll = document.getElementById("admPermSelectAll");
    const admPermClearAll = document.getElementById("admPermClearAll");
    const adminAdminsRefresh = document.getElementById("adminAdminsRefresh");

    if (adminNewAdminBtn) adminNewAdminBtn.addEventListener("click", () => openAdminForm(null));
    if (admFormCloseBtn) admFormCloseBtn.addEventListener("click", closeAdminForm);
    if (admFormCancelBtn) admFormCancelBtn.addEventListener("click", closeAdminForm);
    if (adminAdminsRefresh) adminAdminsRefresh.addEventListener("click", loadAdminsList);
    if (admPermSelectAll) {
      admPermSelectAll.addEventListener("click", () => {
        document.querySelectorAll('input[name="admPerm"]').forEach((cb) => { cb.checked = true; });
      });
    }
    if (admPermClearAll) {
      admPermClearAll.addEventListener("click", () => {
        document.querySelectorAll('input[name="admPerm"]').forEach((cb) => { cb.checked = false; });
      });
    }
    if (admFormSaveBtn) {
      admFormSaveBtn.addEventListener("click", async () => {
        const id = String(admFormId?.value || "").trim();
        const name = String(admFormName?.value || "").trim();
        const email = String(admFormEmail?.value || "").trim();
        const password = String(admFormPassword?.value || "").trim();
        const active = Boolean(admFormActive?.checked);
        const permissions = Array.from(document.querySelectorAll('input[name="admPerm"]:checked')).map((cb) => cb.value);

        if (!name || !email) {
          if (admFormResult) admFormResult.textContent = "Nombre y correo/usuario son requeridos.";
          return;
        }
        if (!id && password.length < 4) {
          if (admFormResult) admFormResult.textContent = "La contraseña debe tener al menos 4 caracteres.";
          return;
        }

        admFormSaveBtn.disabled = true;
        if (admFormResult) admFormResult.textContent = "Guardando...";
        try {
          if (id) {
            const payload = { id, name, email, active, permissions };
            if (password) payload.password = password;
            await apiSend("/api/admin/admins", "PUT", payload);
          } else {
            await apiSend("/api/admin/admins", "POST", { name, email, password, active, permissions });
          }
          closeAdminForm();
          loadAdminsList();
        } catch (err) {
          if (admFormResult) admFormResult.textContent = err?.message || "Error al guardar.";
        } finally {
          admFormSaveBtn.disabled = false;
        }
      });
    }

    let cachedAuditLogs = [];
    const AUDIT_CAT_LABELS = {
      admins: "Administradores",
      referidos: "Referidos",
      reportes: "Reportes",
      startup: "Inicio de App",
      puntos: "Carga de Puntos",
      pendientes: "Compras de Puntos",
      transacciones: "Transacciones",
      general: "General"
    };

    const renderAuditLogs = () => {
      const listEl = document.getElementById("auditLogsList");
      const q = String(document.getElementById("auditSearchInput")?.value || "").trim().toLowerCase();
      const cat = String(document.getElementById("auditCategoryFilter")?.value || "all");
      const roleFilter = String(document.getElementById("auditRoleFilter")?.value || "all");
      if (!listEl) return;

      const filtered = cachedAuditLogs.filter((item) => {
        if (cat !== "all" && item.category !== cat) return false;
        if (roleFilter !== "all" && item.actorRole !== roleFilter) return false;
        if (!q) return true;
        return (
          String(item.action || "").toLowerCase().includes(q) ||
          String(item.actorName || "").toLowerCase().includes(q) ||
          String(item.actorEmail || "").toLowerCase().includes(q) ||
          String(item.target || "").toLowerCase().includes(q) ||
          String(item.details || "").toLowerCase().includes(q)
        );
      });

      if (!filtered.length) {
        listEl.innerHTML = `<div class="aTxEmpty">No hay registros de auditoría para mostrar.</div>`;
        return;
      }

      listEl.innerHTML = "";
      filtered.forEach((item) => {
        const card = document.createElement("div");
        card.className = "aAuditCard";
        const dt = item.timestampMs ? new Date(item.timestampMs) : null;
        const dateTimeStr = dt && !isNaN(dt.getTime())
          ? dt.toLocaleString("es-VE", { dateStyle: "medium", timeStyle: "medium" })
          : "Fecha desconocida";
        const roleBadgeCls = item.actorRole === "superadmin" ? "aBadge--indigo" : "aBadge--ok";
        const roleLabel = item.actorRole === "superadmin" ? "Superadmin" : (item.actorRole === "admin" ? "Admin" : item.actorRole);
        const catLabel = AUDIT_CAT_LABELS[item.category] || item.category;

        card.innerHTML = `
          <div class="aAuditCard__top">
            <div class="aAuditCard__action">
              <span>${escapeHtml(item.action)}</span>
              <span class="aBadge aBadge--muted">${escapeHtml(catLabel)}</span>
            </div>
            <div class="aAuditCard__time">${escapeHtml(dateTimeStr)}</div>
          </div>
          <div class="aAuditCard__meta">
            <span class="aBadge ${roleBadgeCls}">${escapeHtml(roleLabel)}</span>
            <strong>${escapeHtml(item.actorName || "Desconocido")}</strong>
            ${item.actorEmail ? `<span>(${escapeHtml(item.actorEmail)})</span>` : ""}
            ${item.target ? `<span>· Objetivo: <strong>${escapeHtml(item.target)}</strong></span>` : ""}
          </div>
          ${item.details ? `<div class="aAuditCard__details">${escapeHtml(item.details)}</div>` : ""}
        `;
        listEl.appendChild(card);
      });
    };

    const toLocalIsoDate = (d) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    let auditInitialized = false;
    const loadAuditLogs = async () => {
      const listEl = document.getElementById("auditLogsList");
      const resEl = document.getElementById("auditLogsResult");
      if (!listEl) return;
      const fromEl = document.getElementById("auditDateFrom");
      const toEl = document.getElementById("auditDateTo");
      if (!auditInitialized) {
        auditInitialized = true;
        const todayStr = toLocalIsoDate(new Date());
        if (fromEl && !fromEl.value) fromEl.value = todayStr;
        if (toEl && !toEl.value) toEl.value = todayStr;
      }
      if (resEl) resEl.textContent = "Cargando registros de auditoría...";
      try {
        const fromVal = String(fromEl?.value || "").trim();
        const toVal = String(toEl?.value || "").trim();
        const params = new URLSearchParams({ limit: "200" });
        if (fromVal) {
          params.set("from", fromVal);
          const fromMs = new Date(`${fromVal}T00:00:00`).getTime();
          if (Number.isFinite(fromMs)) params.set("fromMs", String(fromMs));
        }
        if (toVal) {
          params.set("to", toVal);
          const toMs = new Date(`${toVal}T23:59:59.999`).getTime();
          if (Number.isFinite(toMs)) params.set("toMs", String(toMs));
        }
        const data = await apiGet(`/api/admin/audit-logs?${params.toString()}`);
        cachedAuditLogs = Array.isArray(data?.logs) ? data.logs : [];
        if (resEl) resEl.textContent = "";
        renderAuditLogs();
      } catch (err) {
        if (resEl) resEl.textContent = err?.message || "Error al cargar auditoría.";
      }
    };

    const auditRefreshBtn = document.getElementById("adminAuditRefresh");
    const auditSearchInput = document.getElementById("auditSearchInput");
    const auditCategoryFilter = document.getElementById("auditCategoryFilter");
    const auditRoleFilter = document.getElementById("auditRoleFilter");
    const auditDateFrom = document.getElementById("auditDateFrom");
    const auditDateTo = document.getElementById("auditDateTo");
    const auditDatePresets = document.getElementById("auditDatePresets");

    if (auditRefreshBtn) auditRefreshBtn.addEventListener("click", loadAuditLogs);
    if (auditSearchInput) auditSearchInput.addEventListener("input", renderAuditLogs);
    if (auditCategoryFilter) auditCategoryFilter.addEventListener("change", renderAuditLogs);
    if (auditRoleFilter) auditRoleFilter.addEventListener("change", renderAuditLogs);
    if (auditDateFrom) {
      auditDateFrom.addEventListener("change", () => {
        auditDatePresets?.querySelectorAll(".aFilterBtn").forEach((b) => b.classList.remove("is-active"));
        loadAuditLogs();
      });
    }
    if (auditDateTo) {
      auditDateTo.addEventListener("change", () => {
        auditDatePresets?.querySelectorAll(".aFilterBtn").forEach((b) => b.classList.remove("is-active"));
        loadAuditLogs();
      });
    }
    if (auditDatePresets) {
      auditDatePresets.addEventListener("click", (e) => {
        const btn = e.target.closest(".aFilterBtn[data-audit-range]");
        if (!btn) return;
        const range = btn.getAttribute("data-audit-range");
        auditDatePresets.querySelectorAll(".aFilterBtn").forEach((b) => b.classList.toggle("is-active", b === btn));

        const today = new Date();
        if (range === "all") {
          if (auditDateFrom) auditDateFrom.value = "";
          if (auditDateTo) auditDateTo.value = "";
        } else if (range === "today") {
          const s = toLocalIsoDate(today);
          if (auditDateFrom) auditDateFrom.value = s;
          if (auditDateTo) auditDateTo.value = s;
        } else if (range === "7d") {
          const start = new Date(today.getTime() - 6 * 86400000);
          if (auditDateFrom) auditDateFrom.value = toLocalIsoDate(start);
          if (auditDateTo) auditDateTo.value = toLocalIsoDate(today);
        } else if (range === "30d") {
          const start = new Date(today.getTime() - 29 * 86400000);
          if (auditDateFrom) auditDateFrom.value = toLocalIsoDate(start);
          if (auditDateTo) auditDateTo.value = toLocalIsoDate(today);
        }
        loadAuditLogs();
      });
    }

    const navigateToPanel = (panel) => {
      if ((panel === "admins" || panel === "auditoria") && !currentAdminMe?.isSuperAdmin) return;
      if (panel !== "admins" && panel !== "auditoria" && !hasPerm(panel)) return;

      switchPanel(panel);
      closeMobileDrawer();

      if (panel === "clientes") loadClients();
      else if (panel === "transacciones") {
        currentTxLimit = 10;
        loadAllTransactions("");
      } else if (panel === "pendientes") loadPendingPayments();
      else if (panel === "metricas") loadAdminStats();
      else if (panel === "cajeros") loadCashiers();
      else if (panel === "comercios") loadMerchants();
      else if (panel === "sedes") loadSedesStats();
      else if (panel === "reportes") {
        loadAdminReports();
        loadReportsConfig();
      } else if (panel === "marketing") {
        loadMarketingUsers();
        loadRedeemedPromotions();
      } else if (panel === "startup") loadAdminPopupConfig();
      else if (panel === "credit_points") {
        if (!allCards || !allCards.length) loadClients();
        const creditSearchEl = document.getElementById("creditClientSearch");
        if (creditSearchEl) setTimeout(() => creditSearchEl.focus(), 60);
      } else if (panel === "admins") loadAdminsList();
      else if (panel === "auditoria") loadAuditLogs();
    };

    document.querySelectorAll(".aSidebar__navItem[data-panel], .aMobileNav__item[data-panel], .aMobileDrawer__tile[data-panel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const panel = btn.getAttribute("data-panel");
        if (panel) navigateToPanel(panel);
      });
    });

    const mobDrawerCreditBtn = document.getElementById("aMobDrawerCreditBtn");
    const mobDrawerCashierBtn = document.getElementById("aMobDrawerCashierBtn");
    const mobDrawerMerchantBtn = document.getElementById("aMobDrawerMerchantBtn");
    const mobNavLogout = document.getElementById("aMobNavLogout");

    if (mobDrawerCreditBtn) mobDrawerCreditBtn.addEventListener("click", () => {
      closeMobileDrawer();
      if (adminCreditPointsBtn) adminCreditPointsBtn.click();
    });
    if (mobDrawerCashierBtn) mobDrawerCashierBtn.addEventListener("click", () => {
      closeMobileDrawer();
      if (adminCreateCashierBtn) adminCreateCashierBtn.click();
    });
    if (mobDrawerMerchantBtn) mobDrawerMerchantBtn.addEventListener("click", () => {
      closeMobileDrawer();
      if (adminCreateMerchantBtn) adminCreateMerchantBtn.click();
    });

    const applyAdminPermissions = (meData) => {
      currentAdminMe = {
        isSuperAdmin: Boolean(meData?.isSuperAdmin),
        permissions: Array.isArray(meData?.permissions) ? meData.permissions : []
      };

      const brandTitle = document.getElementById("aSidebarBrandTitle");
      const brandSub = document.getElementById("aSidebarBrandSub");
      const drawerTitle = document.getElementById("aMobileDrawerTitle");
      const drawerSub = document.getElementById("aMobileDrawerSub");

      const displayTitle = currentAdminMe.isSuperAdmin
        ? "Superadmin"
        : (meData?.name ? String(meData.name) : "Administrador");
      const displaySub = currentAdminMe.isSuperAdmin
        ? "Control total"
        : (meData?.email || "Acceso personalizado");

      if (brandTitle) brandTitle.textContent = displayTitle;
      if (brandSub) brandSub.textContent = displaySub;
      if (drawerTitle) drawerTitle.textContent = displayTitle;
      if (drawerSub) drawerSub.textContent = displaySub;

      document.querySelectorAll('[data-superadmin-only="true"]').forEach((el) => {
        el.hidden = !currentAdminMe.isSuperAdmin;
      });

      document.querySelectorAll("[data-perm]").forEach((el) => {
        const perm = el.getAttribute("data-perm");
        el.hidden = !hasPerm(perm);
      });

      document.querySelectorAll(".aSidebar__group, .aMobileDrawer__group[data-group]").forEach((group) => {
        const visibleItems = group.querySelectorAll("[data-panel]:not([hidden])");
        group.hidden = visibleItems.length === 0;
      });
    };


    if (goQrBtn) goQrBtn.addEventListener("click", () => {
      window.location.href = "/admin/qr";
    });
    const doLogout = async (e) => {
      if (e && typeof e.preventDefault === "function") e.preventDefault();
      try {
        await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
        window.location.replace("/login");
      } catch (err) {
        window.location.replace("/login");
      }
    };
    if (logoutBtn) logoutBtn.addEventListener("click", doLogout);
    if (mobNavLogout) mobNavLogout.addEventListener("click", (e) => doLogout(e));
    if (adminLogoutBtn) adminLogoutBtn.addEventListener("click", doLogout);

    if (adminCreditPointsBtn) {
      adminCreditPointsBtn.addEventListener("click", () => {
        navigateToPanel("credit_points");
      });
    }

    // Dedicated Cargar Puntos panel logic
    (() => {
      const cSearch = document.getElementById("creditClientSearch");
      const cDropdown = document.getElementById("creditSearchDropdown");
      const cCard = document.getElementById("creditClientCard");
      const cAvatar = document.getElementById("creditClientAvatar");
      const cName = document.getElementById("creditClientName");
      const cMeta = document.getElementById("creditClientMeta");
      const cBalance = document.getElementById("creditClientBalance");
      const cClear = document.getElementById("creditClientClear");
      const cAmountBox = document.getElementById("creditAmountBox");
      const cAmountInput = document.getElementById("creditPointsAmount");
      const cSubmitBtn = document.getElementById("creditSubmitBtn");
      const cResult = document.getElementById("creditResult");
      const cPresets = document.getElementById("creditPresets");

      let creditTarget = null;
      let creditTimer = null;

      const selectCreditClient = (client) => {
        creditTarget = client;
        if (cDropdown) cDropdown.hidden = true;
        if (cSearch) cSearch.value = "";
        if (cCard) cCard.hidden = false;
        if (cAmountBox) cAmountBox.hidden = false;
        if (cResult) cResult.textContent = "";

        const initials = String(client.name || "CL")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || "")
          .join("") || "CL";

        if (cAvatar) cAvatar.textContent = initials;
        if (cName) cName.textContent = client.name || "Sin nombre";
        if (cMeta) {
          const parts = [];
          if (client.cedula) parts.push(`CI: ${client.cedula}`);
          if (client.email) parts.push(client.email);
          if (client.sedes) parts.push(client.sedes);
          cMeta.textContent = parts.join(" · ") || client.token;
        }
        if (cBalance) cBalance.textContent = formatPts(client.balance || 0);
        if (cAmountInput) {
          cAmountInput.value = "";
          setTimeout(() => cAmountInput.focus(), 50);
        }
      };

      const renderCreditDropdown = (matches) => {
        if (!cDropdown) return;
        cDropdown.innerHTML = "";
        if (!matches.length) {
          cDropdown.innerHTML = `<div class="aDropdown__empty">No se encontraron clientes</div>`;
          cDropdown.hidden = false;
          return;
        }
        matches.slice(0, 10).forEach((c) => {
          const item = document.createElement("button");
          item.type = "button";
          item.className = "aDropdown__item";
          item.innerHTML = `
            <div>
              <div class="aDropdown__name">${escapeHtml(c.name || "Sin nombre")}</div>
              <div class="aDropdown__cedula">${escapeHtml(c.cedula ? "CI: " + c.cedula : (c.email || c.token))}</div>
            </div>
            <div class="aDropdown__pts">${formatPts(c.balance || 0)} pts</div>
          `;
          item.addEventListener("click", () => selectCreditClient(c));
          cDropdown.appendChild(item);
        });
        cDropdown.hidden = false;
      };

      const filterCreditClients = (q) => {
        const term = String(q || "").trim().toLowerCase();
        if (!term) {
          if (cDropdown) cDropdown.hidden = true;
          return;
        }
        const localMatches = (allCards || []).filter((c) =>
          String(c.name || "").toLowerCase().includes(term) ||
          String(c.cedula || "").toLowerCase().includes(term) ||
          String(c.email || "").toLowerCase().includes(term) ||
          String(c.token || "").toLowerCase().includes(term)
        );
        renderCreditDropdown(localMatches);
      };

      if (cSearch) {
        cSearch.addEventListener("input", () => {
          const val = cSearch.value;
          filterCreditClients(val);
          if (creditTimer) clearTimeout(creditTimer);
          if (val.trim().length >= 2) {
            creditTimer = setTimeout(async () => {
              try {
                const data = await apiGet(`/api/admin/cards?q=${encodeURIComponent(val.trim())}`);
                const remote = Array.isArray(data?.cards) ? data.cards : [];
                if (remote.length && cSearch.value.trim() === val.trim()) {
                  renderCreditDropdown(remote);
                }
              } catch {
                // Keep local matches
              }
            }, 350);
          }
        });
        cSearch.addEventListener("focus", () => {
          if (cSearch.value.trim()) filterCreditClients(cSearch.value);
        });
        document.addEventListener("click", (e) => {
          if (!cSearch.contains(e.target) && !(cDropdown && cDropdown.contains(e.target))) {
            if (cDropdown) cDropdown.hidden = true;
          }
        });
      }

      if (cClear) {
        cClear.addEventListener("click", () => {
          creditTarget = null;
          if (cCard) cCard.hidden = true;
          if (cAmountBox) cAmountBox.hidden = true;
          if (cResult) cResult.textContent = "";
          if (cSearch) cSearch.focus();
        });
      }

      if (cPresets) {
        cPresets.addEventListener("click", (e) => {
          const btn = e.target.closest(".aPresetBtn[data-pts]");
          if (!btn || !cAmountInput) return;
          cAmountInput.value = btn.getAttribute("data-pts") || "";
          cAmountInput.focus();
        });
      }

      if (cSubmitBtn) {
        cSubmitBtn.addEventListener("click", async () => {
          if (!creditTarget) {
            setResult(cResult, "err", "Selecciona un cliente primero.");
            return;
          }
          const pts = Number(cAmountInput?.value || 0);
          if (!Number.isFinite(pts) || pts <= 0) {
            setResult(cResult, "err", "Ingresa una cantidad válida de puntos mayor a 0.");
            return;
          }

          cSubmitBtn.disabled = true;
          setResult(cResult, "info", "Acreditando puntos...");
          try {
            const res = await fetch("/api/admin/manual-credit", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                token: creditTarget.token,
                points: pts
              }),
              credentials: "include"
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.ok) {
              throw new Error(data?.error || "No se pudo acreditar los puntos.");
            }

            const newBal = Number.isFinite(Number(data.newBalance))
              ? Number(data.newBalance)
              : (Number(creditTarget.balance || 0) + pts);
            creditTarget.balance = newBal;
            if (cBalance) cBalance.textContent = formatPts(newBal);
            if (cAmountInput) cAmountInput.value = "";
            setResult(cResult, "ok", data.message || `¡+${formatPts(pts)} puntos acreditados!`);
            loadClients();
            loadAdminStats();
          } catch (err) {
            setResult(cResult, "err", err?.message || "Error al acreditar puntos.");
          } finally {
            cSubmitBtn.disabled = false;
          }
        });
      }
    })();

    const doCreateCashier = async () => {
      const username = String(window.prompt("Nombre de usuario del cajero:") ?? "").trim().toLowerCase();
      if (!username) return;

      const password = String(window.prompt("Contraseña del cajero (mínimo 6 caracteres):") ?? "").trim();
      if (!password) return;

      if (password.length < 6) {
        alert("La contraseña es muy corta.");
        return;
      }

      const name = String(window.prompt("Nombre del cajero (opcional):") ?? "").trim();

      try {
        const res = await fetch("/api/admin/cashiers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ username, password, name })
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          if (res.status === 401) {
            doLogout();
            return;
          }
          alert(String((data == null ? void 0 : data.error) || (data == null ? void 0 : data.message) || `Error (${res.status})`));
          return;
        }

        alert("Cajero creado correctamente.");
        if (panelCajeros && !panelCajeros.hidden) loadCashiers();
      } catch {
        alert("Error de red al crear el cajero.");
      }
    };

    if (adminCreateCashierBtn) {
      adminCreateCashierBtn.addEventListener("click", doCreateCashier);
    }

    const doCreateMerchant = async () => {
      const name = String(window.prompt("Nombre del comercio:") ?? "").trim();
      if (!name) return;

      const email = String(window.prompt("Correo electrónico del comercio:") ?? "").trim();
      if (!email) return;

      try {
        const res = await fetch("/api/admin/invite-merchant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ name, email })
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          if (res.status === 401) {
            doLogout();
            return;
          }
          alert(String(data?.error || data?.message || `Error (${res.status})`));
          return;
        }

        alert("Invitación enviada correctamente al correo proporcionado.");
      } catch {
        alert("Error de red al invitar al comercio.");
      }
    };

    if (adminCreateMerchantBtn) {
      adminCreateMerchantBtn.addEventListener("click", doCreateMerchant);
    }

    const doEditClient = async () => {
      if (!selectedToken) {
        alert("Por favor, selecciona un cliente primero.");
        return;
      }

      const current = allCards.find((c) => c.token === selectedToken) || { name: "", cedula: "", sedes: "" };
      const name = String(window.prompt("Nombre del cliente:", current.name || "") ?? "").trim();
      if (!name) return;

      const cedula = String(window.prompt("Cédula del cliente:", current.cedula || "") ?? "").trim();
      if (!cedula) return;

      const email = String(window.prompt("Correo del cliente:", current.email || "") ?? "").trim();

      const sede = String(window.prompt("Sede del cliente:", current.sedes || "") ?? "").trim();

      setResult(clientsResult, "info", "Actualizando cliente…");
      try {
        const res = await fetch("/api/admin/cards", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ token: selectedToken, name, cedula, sede, email })
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          if (res.status === 401) {
            doLogout();
            return;
          }
          setResult(clientsResult, "err", (data == null ? void 0 : data.error) || `Error (${res.status})`);
          return;
        }

        // Actualizamos los datos localmente en lugar de recargar toda la lista (para no perder la búsqueda)
        const updated = allCards.find((c) => c.token === selectedToken);
        if (updated) {
          if (name) updated.name = name;
          if (cedula) updated.cedula = cedula;
          if (email) updated.email = email;
          if (sede !== undefined) updated.sedes = sede;
          selectClient(updated);
        }
        setResult(clientsResult, "ok", "Datos actualizados.");
      } catch {
        setResult(clientsResult, "err", "Error de red al actualizar.");
      }
    };

    const doDeleteClient = async () => {
      if (!selectedToken) {
        alert("Por favor, selecciona un cliente primero.");
        return;
      }

      const current = allCards.find((c) => c.token === selectedToken) || { name: "", cedula: "" };
      const ok = window.confirm(
        `¿Eliminar al cliente${current.name ? ` "${current.name}"` : ""}${current.cedula ? ` (CI: ${current.cedula})` : ""}?

Esto eliminará también sus transacciones.`
      );
      if (!ok) return;

      const password = String(window.prompt("Introduce tu CLAVE DE ADMINISTRADOR para confirmar la eliminación:") ?? "").trim();
      if (!password) {
        alert("Se requiere la clave para continuar.");
        return;
      }

      setResult(clientsResult, "info", "Eliminando cliente…");
      try {
        const res = await fetch("/api/admin/cards", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ token: selectedToken, password, deleteTransactions: true })
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          if (res.status === 401) {
            doLogout();
            return;
          }
          setResult(clientsResult, "err", (data == null ? void 0 : data.error) || `Error (${res.status})`);
          return;
        }

        clearClient();
        await loadClients();
        if (panelTx && !panelTx.hidden) loadAllTransactions();
        if (panelStats && !panelStats.hidden) loadAdminStats();
        setResult(clientsResult, "ok", "Cliente eliminado.");
      } catch {
        setResult(clientsResult, "err", "Error de red al eliminar.");
      }
    };

    const doResendCard = async () => {
      if (!selectedToken) {
        alert("Por favor, selecciona un cliente primero.");
        return;
      }

      const current = allCards.find((c) => c.token === selectedToken) || { name: "", email: "" };
      if (!current.email || !current.email.includes('@')) {
        alert("Este cliente no tiene un correo válido configurado. Por favor, dale a 'Editar' y asigna un correo electrónico primero.");
        return;
      }

      const ok = window.confirm(`¿Enviar enlace de la tarjeta al correo ${current.email}?`);
      if (!ok) return;

      setResult(clientsResult, "info", "Enviando correo...");
      try {
        const res = await fetch("/api/admin/resend-card", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ token: selectedToken })
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          if (res.status === 401) {
            doLogout();
            return;
          }
          setResult(clientsResult, "err", (data?.error || `Error (${res.status})`));
          return;
        }

        setResult(clientsResult, "ok", "Correo enviado exitosamente.");
      } catch {
        setResult(clientsResult, "err", "Error de red al reenviar la tarjeta.");
      }
    };

    const doDeleteTransaction = async (txId) => {
      const ok = window.confirm("\xBFEst\xE1s seguro de que deseas eliminar esta transacci\xF3n?\n\nEsta acci\xF3n afectar\xE1 el balance del cliente de forma permanente.");
      if (!ok) return;

      const password = window.prompt("Introduce tu CLAVE DE ADMINISTRADOR para confirmar la eliminaci\xF3n:");
      if (password === null) return;
      if (!password.trim()) {
        alert("Se requiere la clave para continuar.");
        return;
      }

      try {
        const res = await fetch("/api/admin/delete-tx", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ id: txId, password: password.trim() })
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          alert("Error: " + ((data == null ? void 0 : data.error) || "Desconocido"));
          return;
        }

        alert("Transacci\xF3n eliminada y balance actualizado.");
        
        // Refresh relevant panels
        if (panelTx && !panelTx.hidden) loadAllTransactions();
        if (selectedToken) {
          await loadClients(); // Refresh client list to get new balance
          const updated = allCards.find(c => c.token === selectedToken);
          if (updated) selectClient(updated);
        } else {
          // If we are in general transactions view, we still want to refresh client data in memory
          loadClients();
        }
        if (panelStats && !panelStats.hidden) loadAdminStats();
      } catch (err) {
        alert("Error de red al intentar eliminar la transacci\xF3n.");
      }
    };

    if (clientEditBtn) clientEditBtn.addEventListener("click", doEditClient);
    if (clientResendBtn) clientResendBtn.addEventListener("click", doResendCard);
    if (clientDeleteBtn) clientDeleteBtn.addEventListener("click", doDeleteClient);

    const getInitials = (name) => {
      const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
      return parts.slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
    };
    const clearClient = () => {
      selectedToken = "";
      if (clientCard) clientCard.hidden = true;
      if (cardTxSection) cardTxSection.hidden = true;
      if (clientEditBtn) clientEditBtn.disabled = true;
      if (clientResendBtn) clientResendBtn.disabled = true;
      if (clientDeleteBtn) clientDeleteBtn.disabled = true;
      if (searchInput) searchInput.value = "";
      if (dropdown) {
        dropdown.hidden = true;
        dropdown.innerHTML = "";
      }
    };
    const selectClient = (c) => {
      var _a, _b;
      selectedToken = c.token;
      if (clientEditBtn) clientEditBtn.disabled = false;
      if (clientResendBtn) clientResendBtn.disabled = false;
      if (clientDeleteBtn) clientDeleteBtn.disabled = false;
      if (searchInput) searchInput.value = "";
      if (dropdown) {
        dropdown.hidden = true;
        dropdown.innerHTML = "";
      }
      if (clientAvatarEl) clientAvatarEl.textContent = getInitials(c.name);
      if (clientNameEl) clientNameEl.textContent = c.name || "\u2014";
      if (clientMetaEl) clientMetaEl.textContent = c.cedula ? `CI: ${c.cedula}` : "Sin c\xE9dula";
      const sedesEl = document.getElementById("aClientSedes");
      if (sedesEl) sedesEl.textContent = `Sede: ${c.sedes || "Sin sede"}`;
      const lastOpenedEl = document.getElementById("aClientLastOpened");
      if (lastOpenedEl) {
        lastOpenedEl.textContent = `Última sesión: ${c.lastOpenedAt ? new Date(c.lastOpenedAt).toLocaleString("es-VE", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "Nunca"}`;
      }
      if (clientBalanceEl) clientBalanceEl.textContent = formatPts((_a = c.balance) != null ? _a : 0);
      const cashEl = document.getElementById("aClientBalanceCash");
      if (cashEl) cashEl.textContent = `\u2248 ${formatPts(Number((_b = c.balance) != null ? _b : 0) / 100)} $`;
      if (clientCard) clientCard.hidden = false;
      if (cardTxSection) {
        cardTxSection.hidden = false;
      }
      if (cardTxHint) cardTxHint.textContent = `Transacciones \xB7 ${c.name || "\u2014"}`;
      currentCardTxLimit = 10;
      loadCardTransactions(c.token);
    };
    if (clientClearBtn) clientClearBtn.addEventListener("click", clearClient);
    const buildDropdown = (query) => {
      if (!dropdown || !searchInput) return;
      const q = query.trim().toLowerCase();
      if (!q) {
        dropdown.hidden = true;
        dropdown.innerHTML = "";
        return;
      }
      const matches = allCards.filter((c) => 
        c.name.toLowerCase().includes(q) || 
        c.cedula.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        c.token.toLowerCase().includes(q)
      ).slice(0, 8);
      dropdown.innerHTML = "";
      if (!matches.length) {
        if (isSearchingRemote) {
          const el = document.createElement("div");
          el.className = "aDropdown__empty";
          el.textContent = "Buscando\u2026";
          dropdown.appendChild(el);
          dropdown.hidden = false;
          return;
        }
        const el = document.createElement("div");
        el.className = "aDropdown__empty";
        el.textContent = "Sin resultados";
        dropdown.appendChild(el);
        dropdown.hidden = false;
        return;
      }
      for (const c of matches) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "aDropdown__item";
        const dateStr = c.lastOpenedAt ? new Date(c.lastOpenedAt).toLocaleString("es-VE", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "Nunca";
        btn.innerHTML = `<span class="aDropdown__name">${c.name || "\u2014"}</span><span class="aDropdown__cedula">${c.cedula || ""} &middot; <span style="opacity:0.7">Acceso: ${dateStr}</span></span><span class="aDropdown__pts">${formatPts(c.balance)} pts</span>`;
        btn.addEventListener("click", () => selectClient(c));
        dropdown.appendChild(btn);
      }
      dropdown.hidden = false;
    };
    let searchTimeout = null;
    let isSearchingRemote = false;
    const performRemoteSearch = async (query) => {
      if (!query || query.length < 2) return;
      isSearchingRemote = true;
      buildDropdown(query);
      try {
        const data = await apiGet(`/api/admin/cards?limit=20&q=${encodeURIComponent(query)}`);
        const results = (Array.isArray(data == null ? void 0 : data.cards) ? data.cards : []).map((c) => ({
          token: String(c.token || "").trim(),
          name: String(c.name || "").trim(),
          email: String(c.email || "").trim(),
          cedula: String(c.cedula || "").trim(),
          sedes: String(c.sedes || "Sin sede").trim(),
          balance: Number(c.balance || 0),
          lastOpenedAt: c.lastOpenedAt || null
        }));
        
        for (const r of results) {
          const idx = allCards.findIndex(c => c.token === r.token);
          if (idx !== -1) {
            allCards[idx] = { ...allCards[idx], ...r };
          } else {
            allCards.push(r);
          }
        }
        isSearchingRemote = false;
        if (searchInput.value.trim().toLowerCase() === query.trim().toLowerCase()) {
          buildDropdown(query);
        }
      } catch (err) {
        isSearchingRemote = false;
        setResult(clientsResult, "err", `Error en búsqueda: ${err.message}`);
      }
    };

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        const val = searchInput.value;
        buildDropdown(val);
        
        if (searchTimeout) clearTimeout(searchTimeout);
        if (val.trim().length >= 2) {
          searchTimeout = setTimeout(() => performRemoteSearch(val), 500);
        }
      });
      searchInput.addEventListener("focus", () => {
        if (searchInput.value) buildDropdown(searchInput.value);
      });
      document.addEventListener("click", (e) => {
        if (!searchInput.contains(e.target) && !(dropdown == null ? void 0 : dropdown.contains(e.target))) {
          if (dropdown) {
            dropdown.hidden = true;
          }
        }
      });
    }
    const renderTopClients = (container, list) => {
      if (!container) return;
      container.innerHTML = "";
      if (!list || !list.length) {
        const empty = document.createElement("div");
        empty.className = "aTxEmpty";
        empty.textContent = "No hay clientes registrados.";
        container.appendChild(empty);
        return;
      }

      const wrap = document.createElement("div");
      wrap.className = "aTopClientsList";

      list.forEach((c, index) => {
        const rank = index + 1;
        const card = document.createElement("div");
        card.className = "aTopClientCard";

        const rankCls = rank === 1 ? "aRank--1" : rank === 2 ? "aRank--2" : rank === 3 ? "aRank--3" : "aRank--n";
        const approxCash = (Number(c.balance || 0) / 100).toFixed(2);
        const initials = String(c.name || "CL")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || "")
          .join("") || "CL";

        card.innerHTML = `
          <div class="aTopClientCard__left">
            <span class="aRank ${rankCls}">${rank}</span>
            <div class="aEntityAvatar">${escapeHtml(initials)}</div>
            <div class="aTopClientCard__info">
              <div class="aTopClientCard__name">${escapeHtml(c.name || "Sin nombre")}</div>
              <div class="aTopClientCard__meta">
                ${c.cedula ? `<span>CI: ${escapeHtml(c.cedula)}</span>` : ""}
                ${c.sedes ? `<span class="aBadge aBadge--indigo">${escapeHtml(c.sedes)}</span>` : ""}
                ${c.email ? `<span class="aTopClientCard__email">${escapeHtml(c.email)}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="aTopClientCard__right">
            <div class="aTopClientCard__pts">
              <strong>${formatPts(c.balance)} pts</strong>
              <span>≈ \$${approxCash}</span>
            </div>
            <button type="button" class="aBtn aBtn--ghost aTopClientCard__btn">Ver detalle</button>
          </div>
        `;

        const openDetail = () => {
          selectClient(c);
          if (clientCard) clientCard.scrollIntoView({ behavior: "smooth", block: "start" });
        };
        card.addEventListener("click", openDetail);
        card.querySelector(".aTopClientCard__btn").addEventListener("click", (e) => {
          e.stopPropagation();
          openDetail();
        });

        wrap.appendChild(card);
      });

      container.appendChild(wrap);
    };

    const loadClients = async () => {
      var _a;
      setResult(clientsResult, "info", "Cargando clientes…");
      const topListEl = document.getElementById("adminTopClientsList");
      if (topListEl && topListEl.children.length === 0) {
        topListEl.innerHTML = `<div class="aStatLoader">Cargando los 50 clientes con más puntos…</div>`;
      }
      try {
        const data = await apiGet("/api/admin/cards?limit=50");
        allCards = (Array.isArray(data == null ? void 0 : data.cards) ? data.cards : []).map((c) => {
          var _a2, _b, _c;
          return {
            token: String((_a2 = c == null ? void 0 : c.token) != null ? _a2 : "").trim(),
            name: String((_b = c == null ? void 0 : c.name) != null ? _b : "").trim(),
            email: String((c == null ? void 0 : c.email) || "").trim(),
            cedula: String((_c = c == null ? void 0 : c.cedula) != null ? _c : "").trim(),
            sedes: String((c == null ? void 0 : c.sedes) || (c == null ? void 0 : c.sede) || "Sin sede").trim(),
            balance: Number.isFinite(Number(c == null ? void 0 : c.balance)) ? Number(c.balance) : 0,
            lastOpenedAt: c.lastOpenedAt || null
          };
        }).filter((c) => c.token);
        
        renderTopClients(topListEl, allCards);
        setResult(clientsResult, "", "");
      } catch (err) {
        if ((err == null ? void 0 : err.status) === 401) {
          doLogout();
          return;
        }
        setResult(clientsResult, "err", (_a = err == null ? void 0 : err.message) != null ? _a : "Error al cargar clientes");
        if (topListEl) {
          topListEl.innerHTML = `<div class="aTxEmpty">Error al cargar clientes.</div>`;
        }
      }
    };

    if (clientsRefresh) clientsRefresh.addEventListener("click", () => loadClients());

    let cachedPurchases = [];
    let purchaseFilterStatus = "all";
    let purchaseSearchQuery = "";
    let purchaseTabsBound = false;

    const filterAndRenderPurchases = () => {
      if (!pendingPaymentsList) return;

      let list = cachedPurchases;

      // Status filter
      if (purchaseFilterStatus !== "all") {
        list = list.filter(p => (p.status || "pending").toLowerCase() === purchaseFilterStatus);
      }

      // Search filter
      const q = purchaseSearchQuery.trim().toLowerCase();
      if (q) {
        list = list.filter(p => {
          const ref = String(p.reference || "").toLowerCase();
          const name = String(p.clientName || "").toLowerCase();
          const card = String(p.cardNumber || "").toLowerCase();
          const ci = String(p.originId || "").toLowerCase();
          const phone = String(p.originPhone || "").toLowerCase();
          const bank = String(p.originBank || "").toLowerCase();
          return ref.includes(q) || name.includes(q) || card.includes(q) || ci.includes(q) || phone.includes(q) || bank.includes(q);
        });
      }

      pendingPaymentsList.innerHTML = "";

      if (list.length === 0) {
        let msg = "No se encontraron compras de puntos.";
        if (purchaseFilterStatus === "pending") msg = "No hay compras en espera por revisar.";
        else if (purchaseFilterStatus === "approved") msg = "No hay compras conciliadas o aprobadas aún.";
        else if (purchaseFilterStatus === "rejected") msg = "No hay compras rechazadas.";
        else if (q) msg = `No se encontraron resultados para "${purchaseSearchQuery}".`;

        pendingPaymentsList.innerHTML = `<div class="aStatLoader" style="color:var(--text-secondary);">${msg}</div>`;
        return;
      }

      list.forEach(p => {
        const item = document.createElement("div");
        const status = (p.status || "pending").toLowerCase();
        item.className = `aPurchaseCard aPurchaseCard--${status}`;

        // Calculate purchase timestamp and points delivery date
        const createdDate = p.createdAt ? new Date(p.createdAt) : null;
        const createdDateStr = createdDate && !isNaN(createdDate.getTime()) ? createdDate.toLocaleString("es-VE", { dateStyle: "medium", timeStyle: "short" }) : "N/A";
        const resolvedDateStr = p.resolvedAt && !isNaN(new Date(p.resolvedAt).getTime()) ? new Date(p.resolvedAt).toLocaleString("es-VE", { dateStyle: "medium", timeStyle: "short" }) : null;

        const isApprovedStatus = status === "approved" || status === "conciliado" || status === "completed" || p.isAutoReconciled === true || p.reference === "Auto-Conciliado";

        // Calculate 10-day availability date
        let availableDate = null;
        if (p.availableAt && !isNaN(new Date(p.availableAt).getTime())) {
          availableDate = new Date(p.availableAt);
        } else if (createdDate && isApprovedStatus) {
          availableDate = new Date(createdDate.getTime() + (10 * 24 * 60 * 60 * 1000));
        }

        const now = new Date();
        let availabilityHtml = "";
        let availabilityShortText = "";

        if (isApprovedStatus && availableDate && !isNaN(availableDate.getTime())) {
          const availableDateStr = availableDate.toLocaleString("es-VE", { dateStyle: "medium", timeStyle: "short" });
          const diffMs = availableDate.getTime() - now.getTime();
          const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

          if (diffMs <= 0) {
            availabilityHtml = `<span style="color: #10b981; font-weight: 700;">✅ Ya acreditados y disponibles</span> <span style="font-size: 11.5px; opacity: 0.8;">(desde el ${availableDateStr})</span>`;
            availabilityShortText = `✅ Ya disponibles (desde ${availableDateStr})`;
          } else {
            availabilityHtml = `<span style="color: #a5b4fc; font-weight: 700;">⏳ Le caerán el ${availableDateStr}</span> <span style="background: rgba(99,102,241,0.25); color: #c7d2fe; padding: 2px 7px; border-radius: 6px; font-size: 11px; font-weight: 700; margin-left: 4px;">en ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}</span>`;
            availabilityShortText = `⏳ Le caerán el ${availableDateStr} (en ${daysLeft}d)`;
          }
        } else if (status === "pending") {
          availabilityHtml = `<span style="color: #fbbf24; font-weight: 700;">⏳ Le caerán 10 días después de ser aprobado</span>`;
          availabilityShortText = `10 días tras aprobación`;
        } else if (status === "rejected") {
          availabilityHtml = `<span style="color: #f87171; font-weight: 700;">❌ No se acreditarán (pago rechazado)</span>`;
          availabilityShortText = `Rechazado`;
        } else {
          availabilityHtml = `<span style="color: rgba(255,255,255,0.6);">En proceso</span>`;
          availabilityShortText = `En proceso`;
        }

        // Status badge
        let badgeHtml = "";
        if (status === "pending") {
          badgeHtml = `<span class="aPurchaseBadge aPurchaseBadge--pending"><span class="aPillDot aPillDot--pending"></span> En espera de revisión</span>`;
        } else if (isApprovedStatus) {
          if (p.isAutoReconciled || p.reference === "Auto-Conciliado") {
            badgeHtml = `<span class="aPurchaseBadge aPurchaseBadge--auto">⚡ Conciliado Automático</span>`;
          } else {
            badgeHtml = `<span class="aPurchaseBadge aPurchaseBadge--approved"><span class="aPillDot aPillDot--approved"></span> Aprobado por Admin</span>`;
          }
        } else if (status === "rejected") {
          badgeHtml = `<span class="aPurchaseBadge aPurchaseBadge--rejected"><span class="aPillDot aPillDot--rejected"></span> Rechazado</span>`;
        }

        // Header
        const header = document.createElement("div");
        header.className = "aPurchaseCard__header";
        header.innerHTML = `
          <div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px;">
              ${badgeHtml}
            </div>
            <div style="font-size: 14.5px; font-weight: 700; color: #fff;">
              Ref: <span style="color: var(--primary, #6366f1);">${p.reference || "N/A"}</span>
              <button type="button" class="aPurchaseCopyBtn" title="Copiar referencia" data-copy="${p.reference || ""}">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" style="display:inline-block; vertical-align:middle;">
                  <rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.8" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="1.8" />
                </svg>
              </button>
            </div>
          </div>
          <div class="aPurchaseAmount">
            <div class="aPurchaseAmount__pts">+${p.amount} pts</div>
            <div class="aPurchaseAmount__bs">Bs. ${p.totalBs || "0"} ${p.rate ? `<span style="font-size: 11px; opacity: 0.7;">(Tasa: ${p.rate})</span>` : ""}</div>
          </div>
        `;

        // Timing banner (Exact Purchase Time & Points Availability Date)
        const timingBanner = document.createElement("div");
        timingBanner.style.cssText = "background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 10px 14px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px;";
        timingBanner.innerHTML = `
          <div style="display: flex; align-items: center; gap: 6px; font-size: 13px; color: rgba(255,255,255,0.85);">
            <span style="opacity: 0.5;">🕒</span>
            <span><strong>Hora de compra:</strong> <span style="color: #fff;">${createdDateStr}</span></span>
          </div>
          <div style="display: flex; align-items: center; gap: 6px; font-size: 13px;">
            <span style="opacity: 0.5;">🎁</span>
            <span><strong>Disponibilidad:</strong> ${availabilityHtml}</span>
          </div>
        `;

        // Resolve best display values
        const displayCedula = p.clientCedula || p.originId || (p.cardNumber && p.cardNumber.length < 15 ? p.cardNumber : "N/A");
        const displayPhone = p.clientPhone || p.originPhone || "";
        const displayBank = p.originBank || (p.isAutoReconciled || p.reference === "Auto-Conciliado" ? "Conciliación Automática" : "N/A");
        const displayOriginPhone = p.originPhone || p.clientPhone || "N/A";
        const displayOriginId = p.originId || p.clientCedula || "N/A";

        // Details grid
        const details = document.createElement("div");
        details.className = "aPurchaseDetailsGrid";
        details.innerHTML = `
          <div class="aPurchaseDetailItem">
            <strong>Cliente</strong>
            <span class="val-highlight">${p.clientName || "Desconocido"}</span><br>
            <span>Cédula: <strong>${displayCedula}</strong></span>
            ${displayPhone ? `<br><span>Tel: ${displayPhone}</span>` : ""}
            ${p.clientEmail ? `<br><span style="font-size: 11px; color: rgba(255,255,255,0.45);">${p.clientEmail}</span>` : ""}
          </div>
          <div class="aPurchaseDetailItem">
            <strong>Pago Móvil Emisor</strong>
            <span>Banco: <span class="val-highlight">${displayBank}</span></span><br>
            <span>Teléfono: ${displayOriginPhone}</span><br>
            <span>Cédula: ${displayOriginId}</span>
          </div>
          <div class="aPurchaseDetailItem">
            <strong>Estado / Resolución</strong>
            <span>Hora Compra: <strong>${createdDateStr}</strong></span><br>
            <span>Disponibilidad: <strong style="color:#a5b4fc;">${availabilityShortText}</strong></span><br>
            ${resolvedDateStr ? `<span>Procesado: ${resolvedDateStr}</span><br>` : ""}
            ${p.resolvedBy ? `<span>Por: <strong>${p.resolvedBy}</strong></span><br>` : ""}
            ${p.matchedTxId ? `<span>ID Match: <code style="font-size:10.5px; opacity:0.7;">${p.matchedTxId}</code></span>` : ""}
          </div>
        `;

        // Actions for pending items
        let actionsEl = null;
        if (status === "pending") {
          actionsEl = document.createElement("div");
          actionsEl.className = "aPurchaseActions";
          
          const approveBtn = document.createElement("button");
          approveBtn.className = "aBtn aBtn--primary";
          approveBtn.style.cssText = "padding: 8px 16px; font-size: 0.85rem; flex: 1; font-weight: 700;";
          approveBtn.textContent = "✓ Aprobar Pago";
          approveBtn.onclick = () => resolvePurchase(p.id, "approve");

          const rejectBtn = document.createElement("button");
          rejectBtn.className = "aBtn aBtn--danger";
          rejectBtn.style.cssText = "padding: 8px 16px; font-size: 0.85rem; flex: 1;";
          rejectBtn.textContent = "✕ Rechazar";
          rejectBtn.onclick = () => resolvePurchase(p.id, "reject");

          actionsEl.appendChild(approveBtn);
          actionsEl.appendChild(rejectBtn);
        }

        item.appendChild(header);
        item.appendChild(timingBanner);
        item.appendChild(details);
        if (actionsEl) item.appendChild(actionsEl);

        // Copy button event
        const copyBtn = item.querySelector(".aPurchaseCopyBtn");
        if (copyBtn) {
          copyBtn.onclick = (e) => {
            e.stopPropagation();
            const text = copyBtn.getAttribute("data-copy");
            if (text && navigator.clipboard) {
              navigator.clipboard.writeText(text);
              const originalColor = copyBtn.style.color;
              copyBtn.style.color = "#10b981";
              setTimeout(() => { copyBtn.style.color = originalColor; }, 1500);
            }
          };
        }

        pendingPaymentsList.appendChild(item);
      });
    };

    const updatePurchaseCounts = (counts) => {
      const cAll = document.getElementById("countPurchasesAll");
      const cPending = document.getElementById("countPurchasesPending");
      const cApproved = document.getElementById("countPurchasesApproved");
      const cRejected = document.getElementById("countPurchasesRejected");

      if (cAll) cAll.textContent = counts?.all ?? 0;
      if (cPending) cPending.textContent = counts?.pending ?? 0;
      if (cApproved) cApproved.textContent = counts?.approved ?? 0;
      if (cRejected) cRejected.textContent = counts?.rejected ?? 0;
    };

    const bindPurchaseControls = () => {
      if (purchaseTabsBound) return;
      purchaseTabsBound = true;

      const tabsContainer = document.getElementById("adminPurchasesFilterTabs");
      if (tabsContainer) {
        tabsContainer.addEventListener("click", (e) => {
          const btn = e.target.closest(".aPillBtn");
          if (!btn) return;
          const status = btn.getAttribute("data-status") || "all";
          purchaseFilterStatus = status;

          tabsContainer.querySelectorAll(".aPillBtn").forEach(b => b.classList.remove("is-active"));
          btn.classList.add("is-active");

          filterAndRenderPurchases();
        });
      }

      const searchInput = document.getElementById("adminPurchasesSearch");
      if (searchInput) {
        searchInput.addEventListener("input", (e) => {
          purchaseSearchQuery = e.target.value || "";
          filterAndRenderPurchases();
        });
      }
    };

    const loadPendingPayments = async () => {
      if (!pendingPaymentsList) return;
      pendingPaymentsList.innerHTML = `<div class="aStatLoader">Cargando compras de puntos...</div>`;
      if (pendingPaymentsResult) pendingPaymentsResult.textContent = "";

      bindPurchaseControls();

      try {
        const data = await apiGet("/api/admin/pending-purchases?status=all");
        if (!data || !data.ok) throw new Error(data?.error || "Error obteniendo compras.");
        
        cachedPurchases = Array.isArray(data.purchases) ? data.purchases : (data.pending || []);
        
        // Update tab counters
        updatePurchaseCounts(data.counts || {
          all: cachedPurchases.length,
          pending: cachedPurchases.filter(p => p.status === "pending").length,
          approved: cachedPurchases.filter(p => p.status === "approved").length,
          rejected: cachedPurchases.filter(p => p.status === "rejected").length
        });

        filterAndRenderPurchases();

      } catch (err) {
        pendingPaymentsList.innerHTML = `<div class="aStatLoader" style="color:#ef4444;">Error al cargar compras: ${err.message || err}</div>`;
      }
    };

    const resolvePurchase = async (id, action) => {
      const actionLabel = action === "approve" ? "aprobar y programar los puntos de" : "rechazar";
      if (!confirm(`¿Estás seguro de que deseas ${actionLabel} este pago?`)) return;
      
      try {
        if (pendingPaymentsResult) {
          pendingPaymentsResult.style.color = "var(--text-primary)";
          pendingPaymentsResult.textContent = "Procesando...";
        }
        
        const response = await apiPost("/api/admin/resolve-purchase", { id, action });
        if (response && response.ok) {
          if (pendingPaymentsResult) {
            pendingPaymentsResult.style.color = "#10b981";
            pendingPaymentsResult.textContent = response.message || "Pago procesado exitosamente.";
          }
          await loadPendingPayments();
        } else {
          throw new Error(response?.error || "Error al procesar el pago");
        }
      } catch (err) {
        if (pendingPaymentsResult) {
          pendingPaymentsResult.style.color = "#ef4444";
          pendingPaymentsResult.textContent = String(err.message || err);
        }
      }
    };

    if (pendingPaymentsRefresh) {
      pendingPaymentsRefresh.addEventListener("click", loadPendingPayments);
    }


    const loadAllTransactions = async (branch = selectedBranch) => {
      var _a;
      if (!txList) return;
      selectedBranch = branch;

      // Update header to reflect if we're filtering
      const titleEl = panelTx.querySelector(".aPanel__title");
      const subEl = panelTx.querySelector(".aPanel__sub");
      if (selectedBranch) {
        if (titleEl) titleEl.innerHTML = `Tx: ${selectedBranch} <button id="clearBranchFilter" style="font-size: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.1); color: #fff; padding: 2px 6px; border-radius: 4px; margin-left: 8px; cursor: pointer; vertical-align: middle;">Limpiar</button>`;
        if (subEl) subEl.textContent = `Viendo transacciones de esta sede`;
        const btn = document.getElementById("clearBranchFilter");
        if (btn) btn.onclick = () => loadAllTransactions("");
      } else {
        if (titleEl) titleEl.textContent = `Transacciones`;
        if (subEl) subEl.textContent = `Historial reciente de todas las tarjetas`;
      }

      if (adminTxLoadMore) adminTxLoadMore.disabled = true;
      setResult(txResult, "info", "Cargando\u2026");
      try {
        let url = `/api/admin/transactions?limit=${currentTxLimit}`;
        if (selectedBranch) url += `&branch=${encodeURIComponent(selectedBranch)}`;
        const data = await apiGet(url);
        const txs = Array.isArray(data == null ? void 0 : data.transactions) ? data.transactions : [];
        renderTxTable(txList, txs, "all");
        setResult(txResult, "", "");
        if (adminTxLoadMore) {
          adminTxLoadMore.hidden = txs.length < currentTxLimit;
          adminTxLoadMore.disabled = false;
        }
      } catch (err) {
        if ((err == null ? void 0 : err.status) === 401) {
          doLogout();
          return;
        }
        if (adminTxLoadMore) adminTxLoadMore.disabled = false;
        setResult(txResult, "err", (_a = err == null ? void 0 : err.message) != null ? _a : "Error");
      }
    };
    const loadCardTransactions = async (token) => {
      var _a;
      if (!cardTxList) return;
      if (adminCardTxLoadMore) adminCardTxLoadMore.disabled = true;
      setResult(cardTxResult, "info", "Cargando\u2026");
      try {
        const data = await apiGet(`/api/admin/transactions?token=${encodeURIComponent(token)}&limit=${currentCardTxLimit}`);
        const txs = Array.isArray(data == null ? void 0 : data.transactions) ? data.transactions : [];
        renderTxTable(cardTxList, txs, "card");
        setResult(cardTxResult, "", "");
        if (adminCardTxLoadMore) {
          adminCardTxLoadMore.hidden = txs.length < currentCardTxLimit;
          adminCardTxLoadMore.disabled = false;
        }
      } catch (err) {
        if ((err == null ? void 0 : err.status) === 401) {
          doLogout();
          return;
        }
        if (adminCardTxLoadMore) adminCardTxLoadMore.disabled = false;
        setResult(cardTxResult, "err", (_a = err == null ? void 0 : err.message) != null ? _a : "Error");
      }
    };
    if (adminTxLoadMore) {
      adminTxLoadMore.addEventListener("click", () => {
        currentTxLimit += 10;
        loadAllTransactions();
      });
    }
    if (adminCardTxLoadMore) {
      adminCardTxLoadMore.addEventListener("click", () => {
        currentCardTxLimit += 10;
        loadCardTransactions(selectedToken);
      });
    }
    if (txRefresh) {
      txRefresh.addEventListener("click", () => {
        currentTxLimit = 10;
        loadAllTransactions();
      });
    }

    let currentSedesRange = "day";
    const loadSedesStats = async (range = currentSedesRange) => {
      if (!sedesList) return;
      currentSedesRange = range;
      
      const filterGroup = document.getElementById("sedesFilterGroups");
      if (filterGroup) {
        filterGroup.querySelectorAll(".aFilterBtn").forEach(btn => {
          btn.classList.toggle("is-active", btn.getAttribute("data-range") === range);
        });
      }

      setResult(sedesResult, "info", "Cargando desglose de sedes\u2026");
      try {
        const data = await apiGet(`/api/admin/stats?range=${encodeURIComponent(range)}`);
        renderSedesTable(sedesList, data);
        setResult(sedesResult, "", "");
      } catch (err) {
        if ((err == null ? void 0 : err.status) === 401) {
          doLogout();
          return;
        }
        setResult(sedesResult, "err", (err == null ? void 0 : err.message) || "Error al cargar sedes");
      }
    };

    const sedesFilterGroup = document.getElementById("sedesFilterGroups");
    if (sedesFilterGroup) {
      sedesFilterGroup.addEventListener("click", (e) => {
        const btn = e.target.closest(".aFilterBtn");
        if (btn) {
          const range = btn.getAttribute("data-range");
          if (range) loadSedesStats(range);
        }
      });
    }

    const renderSedesTable = (container, data) => {
      if (!container) return;
      container.innerHTML = "";

      const earned = data.earnedByBranch || {};
      const redeemed = data.redeemedByBranch || {};
      const clients = data.clientsByBranch || {};

      const branches = [...new Set([
        ...Object.keys(earned),
        ...Object.keys(redeemed),
        ...Object.keys(clients)
      ])].sort();

      if (!branches.length) {
        const empty = document.createElement("div");
        empty.className = "aTxEmpty";
        empty.textContent = "No hay datos de sedes registrados";
        container.appendChild(empty);
        return;
      }

      const grid = document.createElement("div");
      grid.className = "aSedesGrid";

      for (const b of branches) {
        const bEarned = earned[b] || 0;
        const bRedeemed = redeemed[b] || 0;
        const bClients = clients[b] || 0;
        const bBalance = bEarned - bRedeemed;
        const totalVol = bEarned + bRedeemed;
        const earnedPct = totalVol > 0 ? Math.round((bEarned / totalVol) * 100) : 50;

        const card = document.createElement("div");
        card.className = "aSedeCard";
        card.innerHTML = `
          <div class="aSedeCard__head">
            <div>
              <div class="aSedeCard__name">${escapeHtml(b)}</div>
              <div class="aSedeCard__sub">${bClients} ${bClients === 1 ? "cliente" : "clientes"}</div>
            </div>
            <span class="aBadge ${bBalance >= 0 ? "aBadge--ok" : "aBadge--danger"}">
              ${bBalance >= 0 ? "+" : ""}${formatPts(bBalance)} pts
            </span>
          </div>
          <div class="aSedeCard__metrics">
            <div class="aSedeCard__metric">
              <span>Acreditados</span>
              <strong style="color:#34d399;">+${formatPts(bEarned)}</strong>
            </div>
            <div class="aSedeCard__metric">
              <span>Canjeados</span>
              <strong style="color:#f87171;">-${formatPts(bRedeemed)}</strong>
            </div>
          </div>
          <div class="aSedeCard__bar">
            <div class="aSedeCard__barFill" style="width:${earnedPct}%"></div>
          </div>
          <div class="aSedeCard__foot">Toca para ver transacciones →</div>
        `;

        card.addEventListener("click", () => {
          currentTxLimit = 10;
          selectedBranch = b;
          switchPanel("transacciones");
          loadAllTransactions(b);
        });

        grid.appendChild(card);
      }
      container.appendChild(grid);
    };

    if (sedesRefresh) sedesRefresh.addEventListener("click", loadSedesStats);

    // --- REPORTS PANEL INTERACTIVITY ---

    const apiPost = async (path, bodyObj) => {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyObj),
        credentials: "include"
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const err = new Error((data == null ? void 0 : data.error) || (data == null ? void 0 : data.message) || `Error (${res.status})`);
        err.status = res.status;
        throw err;
      }
      return data;
    };

    const loadAdminReports = async () => {
      if (!panelReportes) return;
      
      // Update filter buttons UI
      const periodFilterGroup = document.getElementById("reportPeriodFilterGroups");
      if (periodFilterGroup) {
        periodFilterGroup.querySelectorAll(".aFilterBtn").forEach(btn => {
          btn.classList.toggle("is-active", btn.getAttribute("data-period") === currentReportPeriod);
        });
      }

      // Initialize date input value if it hasn't been set
      if (reportDateInput && !reportDateInput.value) {
        reportDateInput.value = currentReportDate;
      }

      // Set loading state
      if (reportActionStatus) {
        reportActionStatus.className = "aResult aResult--info";
        reportActionStatus.textContent = "Cargando datos del reporte...";
      }

      try {
        const data = await apiGet(`/api/admin/reports?date=${encodeURIComponent(currentReportDate)}&period=${encodeURIComponent(currentReportPeriod)}`);
        
        // Update stats cards
        if (repNewClientsVal) repNewClientsVal.textContent = data.totalNewClients;
        if (repCreditedVal) repCreditedVal.textContent = `+${formatPts(data.totalPointsCredited)} pts`;
        if (repRedeemedVal) repRedeemedVal.textContent = `-${formatPts(data.totalPointsRedeemed)} pts`;
        
        if (repBalanceVal) {
          const balance = Number(data.totalBalance || 0);
          repBalanceVal.textContent = `${balance >= 0 ? "+" : ""}${formatPts(balance)} pts`;
          
          if (balance >= 0) {
            repBalanceVal.style.color = "#10b981";
          } else {
            repBalanceVal.style.color = "#f43f5e";
          }
        }
        
        if (repTotalClientsHistorical) repTotalClientsHistorical.textContent = data.totalClients || 0;

        // Render date range label
        if (reportPeriodLabel) {
          const startD = new Date(data.startDate);
          const endD = new Date(data.endDate);
          
          let periodText = "";
          if (currentReportPeriod === "day") {
            periodText = `Reporte Diario del ${startD.toLocaleDateString("es-VE", { timeZone: "America/Caracas", day: "2-digit", month: "2-digit", year: "numeric" })}`;
          } else if (currentReportPeriod === "week") {
            periodText = `Reporte Semanal: del ${startD.toLocaleDateString("es-VE", { timeZone: "America/Caracas", day: "2-digit", month: "2-digit" })} al ${endD.toLocaleDateString("es-VE", { timeZone: "America/Caracas", day: "2-digit", month: "2-digit", year: "numeric" })}`;
          } else if (currentReportPeriod === "month") {
            periodText = `Reporte Mensual: ${startD.toLocaleDateString("es-VE", { timeZone: "America/Caracas", month: "long", year: "numeric" }).toUpperCase()}`;
          } else if (currentReportPeriod === "year") {
            periodText = `Reporte Anual del Año ${startD.getFullYear()}`;
          }
          reportPeriodLabel.textContent = periodText;
        }

        // Render Sede breakdown table body
        if (reportSedesTableBody) {
          reportSedesTableBody.innerHTML = "";
          
          if (!data.branches || data.branches.length === 0) {
            const row = document.createElement("tr");
            row.innerHTML = `<td colspan="5" style="padding: 20px; text-align: center; color: rgba(255,255,255,0.4);">No hay actividad en ninguna sede en este período.</td>`;
            reportSedesTableBody.appendChild(row);
          } else {
            data.branches.forEach(b => {
              const row = document.createElement("tr");
              row.style.borderBottom = "1px solid rgba(255,255,255,0.05)";
              
              const formattedCredited = formatPts(b.pointsCredited);
              const formattedRedeemed = formatPts(b.pointsRedeemed);
              const formattedBalance = formatPts(b.balance);
              
              const balanceSign = Number(b.balance) > 0 ? `+${formattedBalance}` : formattedBalance;
              const balanceColor = Number(b.balance) >= 0 ? "#10b981" : "#f43f5e";
              
              row.innerHTML = `
                <td style="padding: 12px 8px; text-align: left; font-weight: bold; color: #fff;">${b.branchName}</td>
                <td style="padding: 12px 8px; text-align: center; color: rgba(255,255,255,0.8);">${b.newClients}</td>
                <td style="padding: 12px 8px; text-align: right; color: #10b981; font-weight: 500;">+${formattedCredited}</td>
                <td style="padding: 12px 8px; text-align: right; color: #f43f5e; font-weight: 500;">-${formattedRedeemed}</td>
                <td style="padding: 12px 8px; text-align: right; color: ${balanceColor}; font-weight: bold;">${balanceSign} pts</td>
              `;
              
              // Allow clicking a branch in report to view its transaction history
              row.style.cursor = "pointer";
              row.addEventListener("click", () => {
                currentTxLimit = 10;
                selectedBranch = b.branchName;
                switchPanel("transacciones");
                loadAllTransactions(b.branchName);
              });
              
              reportSedesTableBody.appendChild(row);
            });
          }
        }

        if (reportActionStatus) {
          reportActionStatus.textContent = "";
          reportActionStatus.className = "aResult";
        }
      } catch (err) {
        console.error("Failed to load reports:", err);
        if (err?.status === 401) {
          doLogout();
          return;
        }
        if (reportActionStatus) {
          reportActionStatus.className = "aResult aResult--err";
          reportActionStatus.textContent = err?.message || "Error al cargar datos del reporte";
        }
      }
    };

    const toggleScheduleInputs = () => {
      if (!reportScheduleEnabled || !reportScheduleTimeGroup || !reportSchedulePeriodGroup) return;
      const isEnabled = reportScheduleEnabled.checked;
      reportScheduleTimeGroup.style.opacity = isEnabled ? "1" : "0.3";
      reportScheduleTimeGroup.style.pointerEvents = isEnabled ? "auto" : "none";
      reportSchedulePeriodGroup.style.opacity = isEnabled ? "1" : "0.3";
      reportSchedulePeriodGroup.style.pointerEvents = isEnabled ? "auto" : "none";
    };

    const loadReportsConfig = async () => {
      try {
        const data = await apiGet("/api/admin/reports-config");
        // Parse emails string → array
        configuredReportEmails = (data.emails || "")
          .split(",")
          .map(e => e.trim().toLowerCase())
          .filter(e => emailRegex.test(e));
        renderConfiguredEmails();
        if (reportScheduleEnabled) reportScheduleEnabled.checked = !!data.scheduleEnabled;
        if (reportScheduleTime) reportScheduleTime.value = data.scheduleTime || "18:00";
        if (reportSchedulePeriod) reportSchedulePeriod.value = data.schedulePeriod || "day";
        toggleScheduleInputs();
      } catch (err) {
        console.error("Failed to load reports config:", err);
      }
    };

    const saveReportsConfig = async (e) => {
      if (e) e.preventDefault();
      if (!reportConfigResult) return;

      reportConfigResult.className = "aResult aResult--info";
      reportConfigResult.textContent = "Guardando configuración...";

      try {
        const response = await apiPost("/api/admin/reports-config", {
          emails: configuredReportEmails.join(", "),
          scheduleEnabled: reportScheduleEnabled ? reportScheduleEnabled.checked : false,
          scheduleTime: reportScheduleTime ? reportScheduleTime.value : "18:00",
          schedulePeriod: reportSchedulePeriod ? reportSchedulePeriod.value : "day"
        });
        reportConfigResult.className = "aResult aResult--ok";
        reportConfigResult.textContent = "Configuración de reportes guardada con éxito.";

        // Re-sync the list from canonical server response
        configuredReportEmails = (response.emails || "")
          .split(",")
          .map(e => e.trim().toLowerCase())
          .filter(e => emailRegex.test(e));
        renderConfiguredEmails();
        if (reportScheduleEnabled) reportScheduleEnabled.checked = !!response.scheduleEnabled;
        if (reportScheduleTime) reportScheduleTime.value = response.scheduleTime || "18:00";
        if (reportSchedulePeriod) reportSchedulePeriod.value = response.schedulePeriod || "day";
        toggleScheduleInputs();

        setTimeout(() => {
          if (reportConfigResult.textContent.includes("éxito")) {
            reportConfigResult.textContent = "";
            reportConfigResult.className = "aResult";
          }
        }, 5000);
      } catch (err) {
        reportConfigResult.className = "aResult aResult--err";
        reportConfigResult.textContent = err?.message || "Error al guardar configuración";
      }
    };

    const adminReferralConfigForm = document.getElementById("adminReferralConfigForm");
    const adminReferralBonusPercent = document.getElementById("adminReferralBonusPercent");
    const adminReferralConfigResult = document.getElementById("adminReferralConfigResult");

    const loadReferralConfig = async () => {
      try {
        const data = await apiGet("/api/admin/referral-config");
        if (adminReferralBonusPercent && data.settings) {
          adminReferralBonusPercent.value = data.settings.bonusPercent ?? 5;
        }
      } catch (err) {
        console.error("Failed to load referral config:", err);
      }
    };

    const saveReferralConfig = async (e) => {
      if (e) e.preventDefault();
      if (!adminReferralConfigResult) return;

      adminReferralConfigResult.className = "aResult aResult--info";
      adminReferralConfigResult.textContent = "Guardando configuración...";

      try {
        const percentVal = adminReferralBonusPercent ? Number(adminReferralBonusPercent.value) : 5;
        await apiPost("/api/admin/referral-config", {
          bonusPercent: percentVal
        });
        adminReferralConfigResult.className = "aResult aResult--ok";
        adminReferralConfigResult.textContent = "Configuración de referidos guardada con éxito.";

        setTimeout(() => {
          if (adminReferralConfigResult.textContent.includes("éxito")) {
            adminReferralConfigResult.textContent = "";
            adminReferralConfigResult.className = "aResult";
          }
        }, 5000);
      } catch (err) {
        adminReferralConfigResult.className = "aResult aResult--err";
        adminReferralConfigResult.textContent = err?.message || "Error al guardar configuración";
      }
    };

    if (adminReportConfigForm) {
      adminReportConfigForm.addEventListener("submit", saveReportsConfig);
    }
    if (adminReferralConfigForm) {
      adminReferralConfigForm.addEventListener("submit", saveReferralConfig);
      loadReferralConfig();
    }

    const sendReportByEmail = async () => {
      if (!reportActionStatus || !reportSendEmailBtn) return;
      
      const originalText = reportSendEmailBtn.innerHTML;
      reportSendEmailBtn.disabled = true;
      reportSendEmailBtn.style.opacity = "0.7";
      reportSendEmailBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" class="spinner" style="animation: spin 1s linear infinite; display: inline-block; margin-right: 5px;">
          <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2.5" stroke-dasharray="32" stroke-dashoffset="10"></circle>
        </svg>
        Enviando...
      `;
      
      reportActionStatus.className = "aResult aResult--info";
      reportActionStatus.textContent = "Despachando correo del reporte actual...";
      
      try {
        const response = await apiPost("/api/admin/send-report", {
          date: currentReportDate,
          period: currentReportPeriod
        });
        
        reportActionStatus.className = "aResult aResult--ok";
        if (response.devMode) {
          reportActionStatus.textContent = `Reporte simulado enviado con éxito a: ${response.sentTo.join(", ")} (ver consola del servidor)`;
        } else {
          reportActionStatus.textContent = `Reporte enviado con éxito a: ${response.sentTo.join(", ")}`;
        }
        
        setTimeout(() => {
          if (reportActionStatus.className.includes("aResult--ok")) {
            reportActionStatus.textContent = "";
            reportActionStatus.className = "aResult";
          }
        }, 5000);
      } catch (err) {
        reportActionStatus.className = "aResult aResult--err";
        reportActionStatus.textContent = err?.message || "Error al enviar el reporte por correo";
      } finally {
        reportSendEmailBtn.disabled = false;
        reportSendEmailBtn.style.opacity = "1";
        reportSendEmailBtn.innerHTML = originalText;
      }
    };

    // Bind report control events
    if (reportRefresh) {
      reportRefresh.addEventListener("click", loadAdminReports);
    }
    
    if (reportDateInput) {
      reportDateInput.addEventListener("change", (e) => {
        currentReportDate = e.target.value;
        loadAdminReports();
      });
    }

    const reportPeriodFilterGroup = document.getElementById("reportPeriodFilterGroups");
    if (reportPeriodFilterGroup) {
      reportPeriodFilterGroup.addEventListener("click", (e) => {
        const btn = e.target.closest(".aFilterBtn");
        if (btn) {
          const period = btn.getAttribute("data-period");
          if (period) {
            currentReportPeriod = period;
            loadAdminReports();
          }
        }
      });
    }

    if (reportConfigForm) {
      reportConfigForm.addEventListener("submit", saveReportsConfig);
    }

    // Wire up add-email button and Enter key on email input
    if (reportAddEmailBtn) {
      reportAddEmailBtn.addEventListener("click", addReportEmail);
    }
    if (reportEmailInput) {
      reportEmailInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); addReportEmail(); }
      });
    }

    if (reportScheduleEnabled) {
      reportScheduleEnabled.addEventListener("change", toggleScheduleInputs);
    }

    if (reportSendEmailBtn) {
      reportSendEmailBtn.addEventListener("click", sendReportByEmail);
    }

    if (reportPrintBtn) {
      reportPrintBtn.addEventListener("click", () => {
        window.print();
      });
    }

    const doEditCashier = async (id, currentUsername, currentName) => {
      const name = window.prompt(`Nuevo nombre para el cajero ${currentUsername} (deja en blanco para no cambiar el nombre actual):`, currentName || "");
      if (name === null) return;
      const pwd = window.prompt(`Nueva contraseña para ${currentUsername} (deja en blanco para no cambiarla):`);
      if (pwd === null) return;

      if (!name.trim() && !pwd.trim()) {
        alert("No se introdujeron cambios.");
        return;
      }

      const body = { id };
      if (name.trim() !== (currentName || "")) body.name = name.trim();
      if (pwd.trim()) body.password = pwd.trim();

      try {
        const res = await fetch("/api/admin/cashiers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body)
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert((data?.error) || "Error al actualizar cajero");
          return;
        }
        alert("Cajero actualizado correctamente.");
        loadCashiers();
      } catch {
        alert("Error de red al actualizar cajero.");
      }
    };

    const doDeleteCashier = async (id, currentUsername) => {
      if (!window.confirm(`¿Estás seguro de que deseas ELIMINAR al cajero "${currentUsername}"? Esta acción no se puede deshacer.`)) return;
      
      const pwd = window.prompt("Introduce tu CLAVE DE ADMINISTRADOR para confirmar la eliminación:");
      if (!pwd) return;

      try {
        const res = await fetch("/api/admin/cashiers", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ id, password: pwd.trim() }) // We don't verify pwd on backend for this specific route right now, but we prompt to be safe.
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert((data?.error) || "Error al eliminar cajero");
          return;
        }
        alert("Cajero eliminado correctamente.");
        loadCashiers();
      } catch {
        alert("Error de red al eliminar cajero.");
      }
    };

    const loadCashiers = async () => {
      if (!cajerosList) return;
      setResult(cajerosResult, "info", "Cargando cajeros\u2026");
      try {
        const data = await apiGet("/api/admin/cashiers");
        const list = Array.isArray(data == null ? void 0 : data.cashiers) ? data.cashiers : [];
        renderCashiers(cajerosList, list);
        setResult(cajerosResult, "", "");
      } catch (err) {
        if ((err == null ? void 0 : err.status) === 401) {
          doLogout();
          return;
        }
        setResult(cajerosResult, "err", (err == null ? void 0 : err.message) || "Error al cargar cajeros");
      }
    };

    const renderCashiers = (container, list) => {
      if (!container) return;
      container.innerHTML = "";
      if (!list.length) {
        const empty = document.createElement("div");
        empty.className = "aTxEmpty";
        empty.textContent = "No hay cajeros creados";
        container.appendChild(empty);
        return;
      }

      const grid = document.createElement("div");
      grid.className = "aEntityGrid";

      for (const c of list) {
        const card = document.createElement("div");
        card.className = "aEntityCard";
        const initials = String(c.name || c.username || "CJ")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || "")
          .join("") || "CJ";
        const createdStr = c.createdAt ? new Date(c.createdAt).toLocaleDateString("es-VE") : "—";
        const lastStr = c.lastLogin
          ? new Date(c.lastLogin).toLocaleString("es-VE", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })
          : "Nunca";

        card.innerHTML = `
          <div class="aEntityCard__top">
            <div class="aEntityAvatar">${escapeHtml(initials)}</div>
            <div class="aEntityCard__meta">
              <div class="aEntityCard__name">${escapeHtml(c.name || "Sin nombre")}</div>
              <div class="aEntityCard__handle">@${escapeHtml(c.username || "")}</div>
            </div>
            <span class="aBadge ${c.lastLogin ? "aBadge--ok" : "aBadge--muted"}">
              ${c.lastLogin ? "Activo" : "Sin acceso"}
            </span>
          </div>
          <div class="aEntityCard__stats">
            <div><span>Creado</span><strong>${escapeHtml(createdStr)}</strong></div>
            <div><span>Último acceso</span><strong>${escapeHtml(lastStr)}</strong></div>
          </div>
          <div class="aEntityCard__actions">
            <button type="button" class="aBtn aBtn--ghost aMiniBtn" data-action="edit">Editar</button>
            <button type="button" class="aBtn aBtn--danger aMiniBtn" data-action="delete">Eliminar</button>
          </div>
        `;

        card.querySelector('[data-action="edit"]').onclick = () => doEditCashier(c.id, c.username, c.name);
        card.querySelector('[data-action="delete"]').onclick = () => doDeleteCashier(c.id, c.username);
        grid.appendChild(card);
      }
      container.appendChild(grid);
    };

    if (cajerosRefresh) cajerosRefresh.addEventListener("click", loadCashiers);

    const doEditMerchant = async (id, currentUsername, currentName, currentBranchName, currentSettings) => {
      const name = window.prompt(`Nuevo nombre para el comercio ${currentUsername}:`, currentName || "");
      if (name === null) return;
      const branchName = window.prompt(`Nueva sede fija para ${currentUsername}:`, currentBranchName || "");
      if (branchName === null) return;
      
      const currentS = currentSettings || { pointsPerDollar: 1, minRedeemPoints: 0 };
      const pointsPerDollar = window.prompt(`Puntos por cada 1$ gastado (ej: 1 o 1.5):`, currentS.pointsPerDollar ?? 1);
      if (pointsPerDollar === null) return;
      
      const minRedeemPoints = window.prompt(`Mínimo de puntos para canje:`, currentS.minRedeemPoints ?? 0);
      if (minRedeemPoints === null) return;

      const pwd = window.prompt(`Nueva contraseña para ${currentUsername} (deja en blanco para no cambiarla):`);
      if (pwd === null) return;

      const body = { id };
      body.name = name.trim() || currentName;
      body.branchName = branchName.trim() || currentBranchName;
      if (pwd.trim()) body.password = pwd.trim();
      body.settings = {
        pointsPerDollar: Number(pointsPerDollar) || 1,
        minRedeemPoints: Number(minRedeemPoints) || 0,
        isClosed: true // Forzado por ahora según requerimiento
      };

      try {
        const res = await fetch("/api/admin/merchants", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body)
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert(data?.error || "Error al actualizar comercio");
          return;
        }
        alert("Comercio actualizado correctamente.");
        loadMerchants();
      } catch {
        alert("Error de red al actualizar comercio.");
      }
    };

    const doDeleteMerchant = async (id, currentUsername) => {
      if (!window.confirm(`¿Estás seguro de que deseas ELIMINAR el comercio "${currentUsername}"? Esta acción no se puede deshacer.`)) return;

      try {
        const res = await fetch("/api/admin/merchants", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ id })
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert(data?.error || "Error al eliminar comercio");
          return;
        }
        alert("Comercio eliminado correctamente.");
        loadMerchants();
      } catch {
        alert("Error de red al eliminar comercio.");
      }
    };

    const loadMerchants = async () => {
      if (!merchantsList) return;
      setResult(merchantsResult, "info", "Cargando comercios...");
      try {
        const data = await apiGet("/api/admin/merchants");
        const list = Array.isArray(data?.merchants) ? data.merchants : [];
        renderMerchants(merchantsList, list);
        setResult(merchantsResult, "", "");
      } catch (err) {
        if (err?.status === 401) {
          doLogout();
          return;
        }
        setResult(merchantsResult, "err", err?.message || "Error al cargar comercios");
      }
    };

    const renderMerchants = (container, list) => {
      if (!container) return;
      container.innerHTML = "";
      if (!list.length) {
        const empty = document.createElement("div");
        empty.className = "aTxEmpty";
        empty.textContent = "No hay comercios creados";
        container.appendChild(empty);
        return;
      }

      const grid = document.createElement("div");
      grid.className = "aEntityGrid";

      for (const m of list) {
        const card = document.createElement("div");
        card.className = "aEntityCard";
        const initials = String(m.name || m.username || "CM")
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || "")
          .join("") || "CM";
        const createdStr = m.createdAt ? new Date(m.createdAt).toLocaleDateString("es-VE") : "—";
        const lastStr = m.lastLogin
          ? new Date(m.lastLogin).toLocaleString("es-VE", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })
          : "Nunca";

        card.innerHTML = `
          <div class="aEntityCard__top">
            <div class="aEntityAvatar aEntityAvatar--store">${escapeHtml(initials)}</div>
            <div class="aEntityCard__meta">
              <div class="aEntityCard__name">${escapeHtml(m.name || "Sin nombre")}</div>
              <div class="aEntityCard__handle">@${escapeHtml(m.username || "")}</div>
            </div>
            ${m.branchName ? `<span class="aBadge aBadge--indigo">${escapeHtml(m.branchName)}</span>` : ""}
          </div>
          <div class="aEntityCard__stats">
            <div><span>Creado</span><strong>${escapeHtml(createdStr)}</strong></div>
            <div><span>Último acceso</span><strong>${escapeHtml(lastStr)}</strong></div>
          </div>
          <div class="aEntityCard__actions">
            <button type="button" class="aBtn aBtn--ghost aMiniBtn" data-action="tx">Ver Tx</button>
            <button type="button" class="aBtn aBtn--ghost aMiniBtn" data-action="edit">Editar</button>
            <button type="button" class="aBtn aBtn--danger aMiniBtn" data-action="delete">Eliminar</button>
          </div>
        `;

        card.querySelector('[data-action="tx"]').onclick = () => {
          currentTxLimit = 10;
          selectedBranch = m.branchName;
          switchPanel("transacciones");
          loadAllTransactions(m.branchName);
        };
        card.querySelector('[data-action="edit"]').onclick = () => doEditMerchant(m.id, m.username, m.name, m.branchName, m.settings);
        card.querySelector('[data-action="delete"]').onclick = () => doDeleteMerchant(m.id, m.username);

        grid.appendChild(card);
      }

      container.appendChild(grid);
    };

    if (merchantsRefresh) merchantsRefresh.addEventListener("click", loadMerchants);
    let currentStatsRange = "day";
    const loadAdminStats = async (range = currentStatsRange) => {
      const loader = document.getElementById("adminStatsLoader");
      if (loader) loader.hidden = false;
      try {
        const data = await apiGet(`/api/admin/stats?range=${encodeURIComponent(range)}`);
        const elUsers = document.getElementById("stUsers");
        const elEarned = document.getElementById("stPtsEarned");
        const elRedeemed = document.getElementById("stPtsRedeemed");
        const elUsersSub = document.getElementById("stUsersSub");
        if (elUsers) {
          elUsers.textContent = String(data.newUsers || 0);
          if (elUsersSub) elUsersSub.textContent = `Registrados en el periodo (Hist\xF3rico: ${data.totalUsers || 0})`;
        }
        if (elEarned) elEarned.textContent = formatPts(data.pointsEarned || 0);
        if (elRedeemed) elRedeemed.textContent = formatPts(data.pointsRedeemed || 0);
        
        const renderBreakdown = (containerId, obj) => {
          const container = document.getElementById(containerId);
          if (!container) return;
          if (!obj || Object.keys(obj).length === 0) {
            container.innerHTML = "<div style='color: rgba(255,255,255,0.4); text-align: center; font-style: italic;'>Sin datos por sede</div>";
            return;
          }
          let html = "";
          for (const [branch, pts] of Object.entries(obj)) {
            html += `<div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
              <span style="color: rgba(255,255,255,0.7);">${branch}</span>
              <span style="font-weight: 600; color: #fff;">${formatPts(pts)} pts</span>
            </div>`;
          }
          container.innerHTML = html;
        };

        renderBreakdown("stPtsEarnedBreakdown", data.earnedByBranch);
        renderBreakdown("stPtsRedeemedBreakdown", data.redeemedByBranch);
      } catch (err) {
        if ((err == null ? void 0 : err.status) === 401) {
          doLogout();
          return;
        }
      } finally {
        if (loader) loader.hidden = true;
      }
    };
    const statCardEarned = document.getElementById("statCardEarned");
    if (statCardEarned) {
      statCardEarned.addEventListener("click", () => {
        const bd = document.getElementById("stPtsEarnedBreakdown");
        if (bd) bd.style.display = bd.style.display === "none" ? "block" : "none";
      });
    }
    const statCardRedeemed = document.getElementById("statCardRedeemed");
    if (statCardRedeemed) {
      statCardRedeemed.addEventListener("click", () => {
        const bd = document.getElementById("stPtsRedeemedBreakdown");
        if (bd) bd.style.display = bd.style.display === "none" ? "block" : "none";
      });
    }

    const filterBtns = document.querySelectorAll(".aFilterBtn");
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const r = e.target.getAttribute("data-range") || "all";
        currentStatsRange = r;
        filterBtns.forEach((b) => b.classList.remove("is-active"));
        e.target.classList.add("is-active");
        loadAdminStats(r);
      });
    });

    // ── Popup Config Logic (Inicio de App & Popups) ────────────────────
    let popupGalleryImages = [];
    let popupPromotionsList = [];
    let popupControlsBound = false;

    const renderPopupGallery = () => {
      const grid = document.getElementById("popupGalleryGrid");
      const countEl = document.getElementById("popupGalleryCount");
      if (!grid) return;

      if (countEl) countEl.textContent = `${popupGalleryImages.length} ${popupGalleryImages.length === 1 ? 'foto' : 'fotos'}`;

      grid.innerHTML = "";
      if (popupGalleryImages.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 18px; color: rgba(255,255,255,0.4); font-size: 13px;">No hay fotos añadidas aún. Sube al menos una imagen arriba.</div>`;
        return;
      }

      popupGalleryImages.forEach((imgSrc, idx) => {
        const item = document.createElement("div");
        item.className = "aGalleryItem";
        item.innerHTML = `
          <img src="${imgSrc}" alt="Foto ${idx + 1}" />
          <button type="button" class="aGalleryItem__delete" title="Eliminar foto" data-idx="${idx}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        `;

        const delBtn = item.querySelector(".aGalleryItem__delete");
        if (delBtn) {
          delBtn.onclick = (e) => {
            e.stopPropagation();
            popupGalleryImages.splice(idx, 1);
            renderPopupGallery();
          };
        }

        grid.appendChild(item);
      });
    };

    const setPopupActiveMode = (mode) => {
      const typeInput = document.getElementById("popupType");
      if (typeInput) typeInput.value = mode;

      // Update card active classes
      const selector = document.getElementById("popupModeSelector");
      if (selector) {
        selector.querySelectorAll(".aStartupModeCard").forEach(card => {
          card.classList.toggle("is-active", card.getAttribute("data-mode") === mode);
        });
      }

      // Show/hide respective sections
      const promoSec = document.getElementById("popupPromotionSection");
      const randomImagesSec = document.getElementById("popupRandomImagesSection");
      const singleImageSec = document.getElementById("popupCustomImageSection");
      const randomPromoSec = document.getElementById("popupRandomPromoInfoSection");

      if (promoSec) promoSec.style.display = mode === "promotion" ? "block" : "none";
      if (randomImagesSec) randomImagesSec.style.display = mode === "random_images" ? "block" : "none";
      if (singleImageSec) singleImageSec.style.display = mode === "custom_image" ? "block" : "none";
      if (randomPromoSec) randomPromoSec.style.display = mode === "random_promotion" ? "block" : "none";

      if (mode === "random_images") {
        renderPopupGallery();
      }
    };

    const optimizeImage = (file, maxWidth = 800, quality = 0.65) => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (e) => {
          const img = new Image();
          img.src = e.target.result;
          img.onload = () => {
            const canvas = document.createElement("canvas");
            let width = img.width;
            let height = img.height;
            if (width > maxWidth) {
              height *= maxWidth / width;
              width = maxWidth;
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL("image/jpeg", quality));
          };
          img.onerror = reject;
        };
        reader.onerror = reject;
      });
    };

    const bindStartupControls = () => {
      if (popupControlsBound) return;
      popupControlsBound = true;

      // Mode Card click listener
      const selector = document.getElementById("popupModeSelector");
      if (selector) {
        selector.addEventListener("click", (e) => {
          const card = e.target.closest(".aStartupModeCard");
          if (!card) return;
          const mode = card.getAttribute("data-mode") || "none";
          setPopupActiveMode(mode);
        });
      }

      // Promotion Select change preview
      const promoSelect = document.getElementById("popupPromotionSelect");
      if (promoSelect) {
        promoSelect.addEventListener("change", (e) => {
          const pId = e.target.value;
          const promo = popupPromotionsList.find(p => p.id === pId);
          const previewWrap = document.getElementById("popupSelectedPromoPreview");
          const previewImg = document.getElementById("popupSelectedPromoImg");
          if (promo && promo.image && previewWrap && previewImg) {
            previewImg.src = promo.image;
            previewWrap.style.display = "block";
          } else if (previewWrap) {
            previewWrap.style.display = "none";
          }
        });
      }

      // Gallery Dropzone & File Input
      const galleryDropzone = document.getElementById("popupGalleryDropzone");
      const galleryInput = document.getElementById("popupGalleryInput");
      if (galleryDropzone && galleryInput) {
        galleryDropzone.onclick = () => galleryInput.click();

        galleryDropzone.ondragover = (e) => { e.preventDefault(); galleryDropzone.style.borderColor = "#6366f1"; };
        galleryDropzone.ondragleave = () => { galleryDropzone.style.borderColor = ""; };
        galleryDropzone.ondrop = async (e) => {
          e.preventDefault();
          galleryDropzone.style.borderColor = "";
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            await handleGalleryFiles(e.dataTransfer.files);
          }
        };

        galleryInput.onchange = async (e) => {
          if (e.target.files && e.target.files.length > 0) {
            await handleGalleryFiles(e.target.files);
            e.target.value = "";
          }
        };
      }

      const handleGalleryFiles = async (files) => {
        const resultEl = document.getElementById("popupResult");
        if (resultEl) {
          resultEl.textContent = `Procesando ${files.length} imagen(es)...`;
          resultEl.style.color = "#fff";
        }

        for (const file of Array.from(files)) {
          if (!file.type.startsWith("image/")) continue;
          try {
            const base64 = await optimizeImage(file, 800, 0.65);
            popupGalleryImages.push(base64);
          } catch (err) {
            console.error("Error optimizando imagen de galería:", err);
          }
        }

        renderPopupGallery();
        if (resultEl) {
          resultEl.textContent = "Imágenes añadidas a la galería.";
          resultEl.style.color = "#10b981";
          setTimeout(() => { resultEl.textContent = ""; }, 2500);
        }
      };

      // Single Image Dropzone & File Input
      const singleDropzone = document.getElementById("popupSingleDropzone");
      const singleInput = document.getElementById("popupCustomImage");
      if (singleDropzone && singleInput) {
        singleDropzone.onclick = () => singleInput.click();

        singleInput.onchange = async (e) => {
          const file = e.target.files[0];
          const imgPreview = document.getElementById("popupImagePreview");
          const container = document.getElementById("popupSinglePreviewContainer");
          if (!file) return;

          try {
            const base64 = await optimizeImage(file, 800, 0.65);
            if (imgPreview && container) {
              imgPreview.src = base64;
              container.style.display = "block";
            }
          } catch (err) {
            console.error("Error procesando imagen única:", err);
          }
        };
      }

      // Save Button
      const savePopupBtn = document.getElementById("savePopupConfigBtn");
      if (savePopupBtn) {
        savePopupBtn.addEventListener("click", async () => {
          const resultEl = document.getElementById("popupResult");
          const type = document.getElementById("popupType").value || "none";
          let payload = { type };

          if (type === "promotion") {
            const pId = document.getElementById("popupPromotionSelect").value;
            if (!pId) {
              resultEl.textContent = "Por favor selecciona una promoción del catálogo.";
              resultEl.style.color = "#ef4444";
              return;
            }
            payload.promotionId = pId;
          } else if (type === "random_images") {
            if (popupGalleryImages.length === 0) {
              resultEl.textContent = "Debes subir al menos una imagen para la galería aleatoria.";
              resultEl.style.color = "#ef4444";
              return;
            }
            payload.images = popupGalleryImages;
          } else if (type === "custom_image") {
            const imgPreview = document.getElementById("popupImagePreview");
            if (!imgPreview || !imgPreview.src || imgPreview.src.includes("data:,") || document.getElementById("popupSinglePreviewContainer")?.style.display === "none") {
              resultEl.textContent = "Por favor sube una imagen.";
              resultEl.style.color = "#ef4444";
              return;
            }
            payload.imageUrl = imgPreview.src;
          }

          savePopupBtn.disabled = true;
          resultEl.textContent = "Guardando configuración...";
          resultEl.style.color = "#fff";

          try {
            const res = await fetch("/api/admin/popup-config", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              credentials: "include"
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Error al guardar");

            resultEl.textContent = "¡Configuración guardada exitosamente!";
            resultEl.style.color = "#10b981";
            setTimeout(() => { resultEl.textContent = ""; }, 3500);
          } catch (err) {
            resultEl.textContent = err.message || "Error al guardar";
            resultEl.style.color = "#ef4444";
          } finally {
            savePopupBtn.disabled = false;
          }
        });
      }
    };

    const loadAdminPopupConfig = async () => {
      bindStartupControls();

      const promoSelect = document.getElementById("popupPromotionSelect");
      const imgPreview = document.getElementById("popupImagePreview");
      const singleContainer = document.getElementById("popupSinglePreviewContainer");

      // 1. Fetch Promotions for the dropdown
      try {
        const pRes = await fetch("/api/admin/promotions", { credentials: "include" });
        if (pRes.ok) {
          const data = await pRes.json();
          popupPromotionsList = data.promotions || [];
          if (promoSelect) {
            promoSelect.innerHTML = popupPromotionsList.map(p => `<option value="${p.id}">${p.title}</option>`).join("");
          }
        }
      } catch (e) {
        console.error("Error fetching promos for popup config:", e);
      }

      // 2. Fetch current Popup Configuration
      try {
        const res = await fetch("/api/admin/popup-config", { credentials: "include" });
        const config = await res.json().catch(() => ({ type: "none" }));
        const activeType = config.type || "none";

        if (config.type === "random_images") {
          popupGalleryImages = Array.isArray(config.images) ? config.images : (config.imageUrl ? [config.imageUrl] : []);
        } else if (config.type === "custom_image" && config.imageUrl) {
          if (imgPreview && singleContainer) {
            imgPreview.src = config.imageUrl;
            singleContainer.style.display = "block";
          }
        } else if (config.type === "promotion" && config.promotionId) {
          if (promoSelect) {
            promoSelect.value = config.promotionId;
            promoSelect.dispatchEvent(new Event("change"));
          }
        }

        setPopupActiveMode(activeType);

      } catch (err) {
        console.error("Error loading popup config:", err);
      }
    };

    // Expose selectStartupMode globally so inline onclick works instantly
    window.selectStartupMode = (mode) => {
      setPopupActiveMode(mode);
    };

    // Auto-bind controls on startup
    bindStartupControls();

    // Expose loadAdminPopupConfig globally so it can be called from the sidebar
    window.loadAdminPopupConfig = loadAdminPopupConfig;
    const initAuthed = (meData) => {
      showDash();
      applyAdminPermissions(meData);

      const panelOrder = [
        "clientes",
        "transacciones",
        "metricas",
        "pendientes",
        "credit_points",
        "cajeros",
        "comercios",
        "sedes",
        "reportes",
        "referidos",
        "marketing",
        "startup",
        ...(meData?.isSuperAdmin ? ["admins", "auditoria"] : [])
      ];
      const firstAllowed = panelOrder.find((p) => p === "admins" || p === "auditoria" || hasPerm(p));
      if (firstAllowed) {
        navigateToPanel(firstAllowed);
      }

      // Ocultar botón de perfil en admin mode si así se requiere
      if (profileButton) profileButton.hidden = true;
    };

    const checkAuth = async () => {
      try {
        const data = await apiGet("/api/admin/me");
        if (Boolean(data?.authenticated)) {
          const role = String(data?.role || "admin").toLowerCase();
          if (role === "cashier") {
            window.location.replace("/admin/qr");
            return;
          }
          if (role === "merchant") {
            window.location.replace("/comercio/qr");
            return;
          }
          if (role === "marketing") {
            window.location.replace("/admin/promotions");
            return;
          }
          initAuthed(data);
        } else {
          // No session → redirect to shared login page
          window.location.replace("/login");
        }
      } catch (err) {
        window.location.replace("/login");
      } finally {
        document.body.classList.add("is-ready");
      }
    };
    checkAuth();
    return;
  }
  syncBalance();
  loadCardData();
  const toggle = () => {
    syncBalance();
    const expanded = card.getAttribute("aria-expanded") === "true";
    setExpanded(!expanded);
  };
  card.addEventListener("contextmenu", (e) => e.preventDefault());
  card.addEventListener("dragstart", (e) => e.preventDefault());
  if ("PointerEvent" in window) {
    const MOVE_PX = 10;
    let pointerDown = false;
    let startX = 0;
    let startY = 0;
    let moved = false;
    let activePointerId = null;
    card.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointerDown = true;
      moved = false;
      activePointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
    });
    card.addEventListener("pointermove", (e) => {
      if (!pointerDown || e.pointerId !== activePointerId) return;
      if (Math.abs(e.clientX - startX) > MOVE_PX || Math.abs(e.clientY - startY) > MOVE_PX) {
        moved = true;
      }
    });
    card.addEventListener("pointerup", (e) => {
      if (!pointerDown || e.pointerId !== activePointerId) return;
      pointerDown = false;
      activePointerId = null;
      if (!moved) toggle();
    });
    card.addEventListener("pointercancel", () => {
      pointerDown = false;
      activePointerId = null;
    });
  } else {
    card.addEventListener("click", toggle);
  }
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  });
})();
(() => {
  const profileButton = document.getElementById("profileButton");
  const menu = document.getElementById("profileMenu");
  const closeBtn = document.getElementById("profileClose");
  if (!profileButton || !menu) return;
  const setOpen = (open2) => {
    menu.classList.toggle("profileMenu--active", open2);
    menu.setAttribute("aria-hidden", open2 ? "false" : "true");
    profileButton.setAttribute("aria-expanded", open2 ? "true" : "false");
    if (open2) {
      window.setTimeout(() => (closeBtn != null ? closeBtn : profileButton).focus(), 0);
    }
  };
  const close = () => setOpen(false);
  const open = () => setOpen(true);
  profileButton.addEventListener("click", () => {
    const openNow = profileButton.getAttribute("aria-expanded") === "true";
    setOpen(!openNow);
  });
  if (closeBtn) closeBtn.addEventListener("click", close);
  menu.addEventListener("click", (e) => {
    const target = e.target;
    if (target && target instanceof HTMLElement && target.hasAttribute("data-profile-close")) {
      close();
    }
  });
  window.addEventListener("keydown", (e) => {
    if (menu.getAttribute("aria-hidden") === "true") return;
    if (e.key === "Escape") close();
  });
})();
(() => {
  const scanner = document.getElementById("qrScanner");
  const video = document.getElementById("qrVideo");
  const canvas = document.getElementById("qrCanvas");
  const closeBtn = document.getElementById("qrClose");
  const hint = document.getElementById("qrHint");
  const resultEl = document.getElementById("qrResult");
  if (!scanner || !video || !canvas || !qrButton) return;
  let stream = null;
  let scanning = false;
  const ctx = canvas.getContext("2d");
  const scanPopup = (() => {
    try {
      const root = document.createElement("div");
      root.className = "scanPopup";
      root.setAttribute("aria-hidden", "true");
      const backdrop = document.createElement("div");
      backdrop.className = "scanPopup__backdrop";
      const frame = document.createElement("div");
      frame.className = "scanPopup__frame";
      frame.setAttribute("role", "dialog");
      frame.setAttribute("aria-modal", "true");
      frame.setAttribute("aria-label", "Resultado del cobro");
      const icon = document.createElement("div");
      icon.className = "scanPopup__icon";
      icon.setAttribute("aria-hidden", "true");
      const title = document.createElement("div");
      title.className = "scanPopup__title";
      const subtitle = document.createElement("div");
      subtitle.className = "scanPopup__subtitle";
      frame.appendChild(icon);
      frame.appendChild(title);
      frame.appendChild(subtitle);
      root.appendChild(backdrop);
      root.appendChild(frame);
      document.body.appendChild(root);
      const icons = {
        ok: `<svg viewBox="0 0 24 24" width="44" height="44" fill="none" aria-hidden="true"><path d="M20 6L9 17l-5-5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        err: `<svg viewBox="0 0 24 24" width="44" height="44" fill="none" aria-hidden="true"><path d="M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M6 6l12 12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`
      };
      let timer = null;
      const close = () => {
        root.classList.remove("scanPopup--show");
        root.setAttribute("aria-hidden", "true");
        if (timer) window.clearTimeout(timer);
        timer = null;
      };
      const show = ({ kind, headline, detail }) => {
        const k = kind === "ok" ? "ok" : "err";
        icon.innerHTML = icons[k];
        icon.classList.toggle("scanPopup__icon--ok", k === "ok");
        icon.classList.toggle("scanPopup__icon--err", k === "err");
        title.textContent = String(headline != null ? headline : "");
        subtitle.textContent = String(detail != null ? detail : "");
        root.classList.add("scanPopup--show");
        root.setAttribute("aria-hidden", "false");
        if (timer) window.clearTimeout(timer);
        const duration = (detail && detail.length > 30) ? 6000 : 2600;
        timer = window.setTimeout(() => {
          close();
        }, duration);
      };
      root.addEventListener("click", close);
      return { show, close };
    } catch {
      return { show: () => {
      }, close: () => {
      } };
    }
  })();
  const confirmPopup = (() => {
    const root = document.createElement("div");
    root.className = "scanPopup";
    root.setAttribute("aria-hidden", "true");
    const backdrop = document.createElement("div");
    backdrop.className = "scanPopup__backdrop";
    const frame = document.createElement("div");
    frame.className = "scanPopup__frame";
    frame.setAttribute("role", "dialog");
    frame.setAttribute("aria-modal", "true");
    frame.setAttribute("aria-label", "Confirmar cobro");
    const icon = document.createElement("div");
    icon.className = "scanPopup__icon";
    icon.innerHTML = `<svg viewBox="0 0 24 24" width="44" height="44" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2.6"/><path d="M12 8v4l3 3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`;
    const title = document.createElement("div");
    title.className = "scanPopup__title";
    const subtitle = document.createElement("div");
    subtitle.className = "scanPopup__subtitle";
    const actions = document.createElement("div");
    actions.className = "scanPopup__actions";
    actions.style.display = "flex";
    actions.style.gap = "12px";
    actions.style.marginTop = "24px";
    actions.style.width = "100%";
    const applyBtnStyles = (btn) => {
      btn.style.flex = "1";
      btn.style.padding = "14px";
      btn.style.borderRadius = "14px";
      btn.style.border = "1px solid rgba(255,255,255,0.1)";
      btn.style.background = "rgba(255,255,255,0.05)";
      btn.style.color = "#fff";
      btn.style.fontWeight = "600";
      btn.style.fontSize = "15px";
      btn.style.cursor = "pointer";
    };
    const btnCancel = document.createElement("button");
    btnCancel.type = "button";
    btnCancel.textContent = "Cancelar";
    applyBtnStyles(btnCancel);
    const btnAccept = document.createElement("button");
    btnAccept.type = "button";
    btnAccept.textContent = "Aceptar";
    applyBtnStyles(btnAccept);
    btnAccept.style.background = "#a5b4fc";
    btnAccept.style.color = "#1e1b4b";
    btnAccept.style.borderColor = "#a5b4fc";
    actions.appendChild(btnCancel);
    actions.appendChild(btnAccept);
    frame.appendChild(icon);
    frame.appendChild(title);
    frame.appendChild(subtitle);
    frame.appendChild(actions);
    root.appendChild(backdrop);
    root.appendChild(frame);
    document.body.appendChild(root);
    let currentResolve = null;
    const close = (result = false) => {
      root.classList.remove("scanPopup--show");
      root.setAttribute("aria-hidden", "true");
      if (currentResolve) {
        currentResolve(result);
        currentResolve = null;
      }
    };
    const request = ({ points, desc }) => {
      return new Promise((resolve) => {
        console.log("[QR Scanner] Mostrando modal de confirmacion con:", points, "pts. Descripci\xF3n:", desc);
        currentResolve = resolve;
        title.textContent = `Pagar ${points} pts`;
        subtitle.textContent = desc ? `Referencia: ${desc}` : "\xBFConfirmas el pago de puntos?";
        root.classList.add("scanPopup--show");
        root.setAttribute("aria-hidden", "false");
      });
    };
    btnCancel.addEventListener("click", () => close(false));
    btnAccept.addEventListener("click", () => close(true));
    backdrop.addEventListener("click", () => close(false));
    return { request };
  })();
  const getTokenFromUrl = () => {
    try {
      const url = new URL(window.location.href);
      const qp = (url.searchParams.get("token") || url.searchParams.get("t") || "").trim();
      if (qp) return qp;
      const path = url.pathname || "";
      if (path.startsWith("/card/")) {
        return decodeURIComponent(path.slice("/card/".length)).trim();
      }
    } catch {
    }
    return "";
  };
  const syncDisplayedBalance = (balance) => {
    const pointsEl = document.getElementById("points");
    const balanceEl = document.getElementById("clientBalance");
    const n = Number(balance);
    if (!Number.isFinite(n)) return;
    if (pointsEl) pointsEl.textContent = formatPts(n);
    const pointsCashEl = document.getElementById("pointsCash");
    if (pointsCashEl) pointsCashEl.textContent = `\u2248 ${formatPts(n / 100)} $`;
    if (balanceEl) {
      balanceEl.textContent = formatPts(n);
      const detailCashEl = document.getElementById("clientBalanceCash");
      if (detailCashEl) detailCashEl.textContent = `\u2248 ${formatPts(n / 100)} $`;
    }
  };
  const tryParseScannedUrl = (raw) => {
    const text = String(raw != null ? raw : "").trim();
    if (!text) return null;
    try {
      if (text.startsWith("http://") || text.startsWith("https://")) {
        return new URL(text);
      }
      if (/^[a-z0-9-]+\.[a-z]{2,}(\/|\?|$)/i.test(text)) {
        return new URL(`https://${text}`);
      }
      if (text.startsWith("/")) {
        return new URL(text, window.location.origin);
      }
      if (text.startsWith("?") && text.includes("points=") && text.includes("sig=")) {
        return new URL(`/api/pos/redeem${text}`, window.location.origin);
      }
      return new URL(`/${text}`, window.location.origin);
    } catch {
      return null;
    }
  };
  const extractRedeemParams = (raw) => {
    const url = tryParseScannedUrl(raw);
    const text = String(raw != null ? raw : "").trim();
    const fromUrl = (u) => {
      if (!u) return null;
      const pathname = u.pathname || "";
      if (!pathname.endsWith("/api/pos/redeem")) return null;
      const points = u.searchParams.get("points") || "";
      const ts = u.searchParams.get("ts") || "";
      const nonce = u.searchParams.get("nonce") || "";
      const desc = u.searchParams.get("desc") || "";
      const sig = u.searchParams.get("sig") || "";
      if (!points || !ts || !nonce || !sig) return null;
      return { points, ts, nonce, desc, sig, parsedFrom: "url" };
    };
    const direct = fromUrl(url);
    if (direct) return direct;
    if (text.includes("/api/pos/redeem")) {
      try {
        const idx = text.indexOf("/api/pos/redeem");
        const tail = text.slice(idx);
        const u = new URL(tail.startsWith("/") ? tail : `/${tail}`, window.location.origin);
        const p = fromUrl(u);
        if (p) return { ...p, parsedFrom: "tail" };
      } catch {
      }
    }
    return null;
  };
  const redeemIfChargeUrl = async (raw) => {
    const params = extractRedeemParams(raw);
    if (!params) return false;
    const confirmed = await confirmPopup.request({
      points: params.points,
      desc: params.desc
    });
    if (!confirmed) {
      return true;
    }
    const redeemUrl = new URL("/api/pos/redeem", window.location.origin);
    redeemUrl.searchParams.set("points", params.points);
    redeemUrl.searchParams.set("ts", params.ts);
    redeemUrl.searchParams.set("nonce", params.nonce);
    if (params.desc) redeemUrl.searchParams.set("desc", params.desc);
    redeemUrl.searchParams.set("sig", params.sig);
    const token = getTokenFromUrl();
    if (!token) {
      scanPopup.show({ kind: "err", headline: "Rechazada", detail: "Token requerido" });
      return true;
    }
    redeemUrl.searchParams.set("token", token);
    try {
      const res = await fetch(redeemUrl.toString(), { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !(data == null ? void 0 : data.ok)) {
        const msg = (data == null ? void 0 : data.error) || (data == null ? void 0 : data.message) || `Error (${res.status})`;
        const normalized = String(msg).toLowerCase();
        if (normalized.includes("cerrado") || normalized.includes("cerrados")) {
          scanPopup.show({ kind: "err", headline: "Rechazada", detail: msg });
        } else if (normalized.includes("insufficient balance") || normalized.includes("saldo")) {
          scanPopup.show({ kind: "err", headline: "Rechazada", detail: "Saldo insuficiente" });
        } else if (normalized.includes("expired")) {
          scanPopup.show({ kind: "err", headline: "Rechazada", detail: "QR vencido" });
        } else if (normalized.includes("not pending") || normalized.includes("used")) {
          scanPopup.show({ kind: "err", headline: "Rechazada", detail: "QR ya usado" });
        } else {
          scanPopup.show({ kind: "err", headline: "Rechazada", detail: "Error al cobrar" });
        }
        return true;
      }
      if (typeof data.balance !== "undefined") {
        syncDisplayedBalance(data.balance);
      }
      scanPopup.show({
        kind: "ok",
        headline: "Exitosa",
        detail: `Nuevo saldo: ${typeof data.balance !== "undefined" ? formatPts(data.balance) : "\u2014"}`
      });
      try {
        window.dispatchEvent(new Event("wallet:activity-refresh"));
      } catch {
      }
      return true;
    } catch {
      scanPopup.show({ kind: "err", headline: "Rechazada", detail: "Error de red" });
      return true;
    }
  };
  const stopStream = () => {
    scanning = false;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  };
  const closeScanner = () => {
    stopStream();
    scanner.classList.remove("scanner--active");
    scanner.setAttribute("aria-hidden", "true");
  };
  const startScanLoop = async () => {
    if (!scanning) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const width = video.videoWidth;
      const height = video.videoHeight;
      if (width && height) {
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(video, 0, 0, width, height);
        try {
          const imageData = ctx.getImageData(0, 0, width, height);
          if (window.jsQR) {
            const qr = window.jsQR(imageData.data, width, height);
            if (qr && qr.data) {
              scanning = false;
              stopStream();
              closeScanner();
              const handled = await redeemIfChargeUrl(qr.data);
              if (!handled) {
                scanPopup.show({ kind: "err", headline: "Rechazada", detail: "QR no v\xE1lido" });
              }
              return;
            }
          }
        } catch {
        }
      }
    }
    if (scanning) {
      window.requestAnimationFrame(() => {
        startScanLoop();
      });
    }
  };
  const openScanner = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      window.alert("Tu navegador no permite usar la c\xE1mara para escanear.");
      return;
    }
    hint.textContent = "Apunta al c\xF3digo QR para escanear";
    resultEl.textContent = "";
    scanner.classList.add("scanner--active");
    scanner.setAttribute("aria-hidden", "false");
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" }
        }
      });
      video.srcObject = stream;
      await video.play();
      scanning = true;
      window.requestAnimationFrame(startScanLoop);
    } catch (err) {
      closeScanner();
      if (err && err.name === "NotAllowedError") {
        window.alert("No se ha concedido permiso para usar la c\xE1mara.");
      } else {
        window.alert("No se ha podido iniciar la c\xE1mara.");
      }
    }
  };
  qrButton.addEventListener("click", () => {
    openScanner();
  });
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      closeScanner();
    });
  }
})();
(() => {
  const refreshBtn = document.getElementById("activityRefresh");
  const mainList = document.querySelector(".activity__list:not(#historyList)");
  const historyList = document.getElementById("historyList");
  const moreBtn = document.getElementById("activityMoreBtn");
  const historyModal = document.getElementById("historyModal");
  const historyCloseBtn = document.getElementById("historyCloseBtn");
  const historyLoadMoreBtn = document.getElementById("historyLoadMoreBtn");
  const historyLoading = document.getElementById("historyLoading");
  if (!refreshBtn || !mainList) return;
  const getTokenFromUrl = () => {
    try {
      const url = new URL(window.location.href);
      const qp = (url.searchParams.get("token") || url.searchParams.get("t") || "").trim();
      if (qp) return qp;
      const path = url.pathname || "";
      if (path.startsWith("/card/")) {
        return decodeURIComponent(path.slice("/card/".length)).trim();
      }
    } catch {
    }
    return "";
  };
  const iconSvg = {
    credit: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="M12 5v14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    debit: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
  };
  const formatTime = (iso) => {
    if (!iso) return "\u2014";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "\u2014";
    return d.toLocaleString("es-VE", {
      year: "2-digit",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  };
  const clearList = (targetList) => {
    if (targetList) targetList.innerHTML = "";
  };
  const renderEmpty = (targetList, text) => {
    if (!targetList) return;
    clearList(targetList);
    const li = document.createElement("li");
    li.className = "activity__item";
    li.innerHTML = `<div class="activity__icon"></div><div class="activity__text"><div class="activity__name">${text}</div><div class="activity__time"></div></div><div class="activity__amount"></div>`;
    targetList.appendChild(li);
  };
  const computeDelta = (t) => {
    const before = t.balanceBefore != null && Number.isFinite(Number(t.balanceBefore)) ? Number(t.balanceBefore) : null;
    const after = t.balanceAfter != null && Number.isFinite(Number(t.balanceAfter)) ? Number(t.balanceAfter) : null;
    if (before !== null && after !== null) return after - before;
    let pts = Number(t.points) || 0;
    if (pts === 0 && t.amount != null) {
      pts = Number(t.amount);
    }
    const type = String(t.type || "");
    if (type === "pos_charge" || type === "transfer_out") return -Math.abs(pts);
    if (type.includes("credit") || type === "transfer_in") return Math.abs(pts);
    return pts;
  };
  const getTitle = (t, delta) => {
    const desc = String(t.description || "").trim();
    if (desc) return desc;
    const type = String(t.type || "").trim();
    if (type === "transfer_out") return `Envío a ${t.recipientName || t.recipientEmail || 'Usuario'}`;
    if (type === "transfer_in") return `Recibido de ${t.senderName || 'Usuario'}`;
    if (type === "pos_charge") return "Pago";
    if (type.includes("credit")) return "Cr\xE9dito";
    if (delta < 0) return "Pago";
    if (delta > 0) return "Cr\xE9dito";
    return "Movimiento";
  };
  const createTxElement = (t) => {
    const delta = computeDelta(t);
    const isNeg = delta < 0;
    const li = document.createElement("li");
    li.className = "activity__item";
    const icon = document.createElement("div");
    icon.className = "activity__icon";
    icon.innerHTML = isNeg ? iconSvg.debit : iconSvg.credit;
    const text = document.createElement("div");
    text.className = "activity__text";
    const name = document.createElement("div");
    name.className = "activity__name";
    name.textContent = getTitle(t, delta);
    const time = document.createElement("div");
    time.className = "activity__time";
    time.textContent = formatTime(t.processedAt || t.createdAt);
    text.appendChild(name);
    text.appendChild(time);
    const amount = document.createElement("div");
    amount.className = `activity__amount${isNeg ? " activity__amount--neg" : ""}`;
    const abs = Math.abs(Number(delta) || 0);
    amount.textContent = `${isNeg ? "-" : "+"}${formatPts(abs)}`;
    li.appendChild(icon);
    li.appendChild(text);
    li.appendChild(amount);
    return li;
  };
  const render = (targetList, transactions, append = false) => {
    if (!targetList) return;
    if (!append) clearList(targetList);
    const txs = Array.isArray(transactions) ? transactions : [];
    if (!txs.length && !append) {
      renderEmpty(targetList, "Sin actividad");
      return;
    }
    for (const t of txs) {
      targetList.appendChild(createTxElement(t));
    }
  };
  let loading = false;
  let lastVisibleTx = null;
  const PAGE_SIZE = 50;

  // Global wallet filter function bound to this scope
  window.walletState.filterActivity = () => {
    const activeId = window.walletState.activeMerchantId;
    let filtered = [];
    if (!activeId) {
      // General card: show only non-merchant transactions
      filtered = window.walletState.allTransactions.filter(t => !t.merchantId);
    } else {
      // Merchant card: show only matching merchant transactions
      filtered = window.walletState.allTransactions.filter(t => t.merchantId === activeId);
    }
    render(mainList, filtered);
    if (historyList) render(historyList, filtered);
  };

  const cargarMasTransacciones = async () => {
    if (loading || !lastVisibleTx) return;
    const token = getTokenFromUrl();
    if (!token) return;
    loading = true;
    if (historyLoadMoreBtn) historyLoadMoreBtn.hidden = true;
    if (historyLoading) historyLoading.hidden = false;
    try {
      const url = `/api/card?mode=activity&token=${encodeURIComponent(token)}&limit=${PAGE_SIZE}&afterDate=${encodeURIComponent(lastVisibleTx.date)}&afterId=${encodeURIComponent(lastVisibleTx.id)}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !(data == null ? void 0 : data.ok)) throw new Error((data == null ? void 0 : data.error) || "Error");
      const txs = Array.isArray(data == null ? void 0 : data.transactions) ? data.transactions : [];
      if (txs.length > 0) {
        window.walletState.allTransactions = window.walletState.allTransactions.concat(txs);
        window.walletState.filterActivity();
        const last = txs[txs.length - 1];
        lastVisibleTx = { id: last.id, date: last.processedAt || last.createdAt };
      }
      if (historyLoadMoreBtn) {
        historyLoadMoreBtn.hidden = txs.length < PAGE_SIZE;
      }
    } catch (err) {
      console.error("Error cargando más transacciones:", err);
    } finally {
      loading = false;
      if (historyLoading) historyLoading.hidden = true;
    }
  };
  const loadActivity = async () => {
    if (loading) return;
    const token = getTokenFromUrl();
    if (!token) return;
    loading = true;
    lastVisibleTx = null;
    refreshBtn.disabled = true;
    renderEmpty(mainList, "Cargando...");
    if (historyList) renderEmpty(historyList, "Cargando...");
    if (historyLoadMoreBtn) historyLoadMoreBtn.hidden = true;
    try {
      const res = await fetch(`/api/card?mode=activity&token=${encodeURIComponent(token)}&limit=${PAGE_SIZE}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !(data == null ? void 0 : data.ok)) {
        const msg = (data == null ? void 0 : data.error) || (data == null ? void 0 : data.message) || `Error (${res.status})`;
        renderEmpty(mainList, msg);
        if (historyList) renderEmpty(historyList, msg);
        return;
      }
      const txs = Array.isArray(data == null ? void 0 : data.transactions) ? data.transactions : [];
      window.walletState.allTransactions = txs;
      window.walletState.filterActivity();
      if (txs.length > 0) {
        const last = txs[txs.length - 1];
        lastVisibleTx = { id: last.id, date: last.processedAt || last.createdAt };
      }
      if (moreBtn) moreBtn.hidden = txs.length < PAGE_SIZE;
      if (historyLoadMoreBtn) historyLoadMoreBtn.hidden = txs.length < PAGE_SIZE;
    } catch {
      renderEmpty(mainList, "Error de red");
      if (historyList) renderEmpty(historyList, "Error de red");
    } finally {
      loading = false;
      refreshBtn.disabled = false;
    }
  };
  if (moreBtn && historyModal && historyCloseBtn) {
    moreBtn.addEventListener("click", () => {
      historyModal.classList.add("historyModal--active");
      historyModal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    });
    historyCloseBtn.addEventListener("click", () => {
      historyModal.classList.remove("historyModal--active");
      historyModal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    });
  }
  if (historyLoadMoreBtn) {
    historyLoadMoreBtn.addEventListener("click", cargarMasTransacciones);
  }
  refreshBtn.addEventListener("click", () => {
    loadActivity();
    if (typeof window.loadCardData === "function") {
      window.loadCardData();
    }
  });
  window.addEventListener("wallet:activity-refresh", () => {
    loadActivity();
  });
  loadActivity();
})();
const themeColorMeta = document.getElementById("themeColor");
if (themeColorMeta && window.matchMedia) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const applyThemeColor = () => {
    themeColorMeta.setAttribute("content", mq.matches ? "#000000" : "#f6f7fb");
  };
  applyThemeColor();
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", applyThemeColor);
  } else {
    mq.addListener(applyThemeColor);
  }
}


document.addEventListener("DOMContentLoaded", () => {
  const refBtn = document.getElementById("profileReferralsBtn");
  if (refBtn) {
    refBtn.addEventListener("click", async () => {
      let token = "";
      try {
        const url = new URL(window.location.href);
        token = (url.searchParams.get("token") || url.searchParams.get("t") || "").trim();
        if (!token) {
          const path = url.pathname || "";
          if (path.startsWith("/card/")) {
            token = decodeURIComponent(path.slice("/card/".length)).trim();
          }
        }
      } catch(e) {}
      
      if (!token) {
        alert("No se encontró el token de tu tarjeta.");
        return;
      }
      
      const refCode = token.substring(0, 6).toUpperCase();
      const shareUrl = `https://form.vmaspuntos.com?ref=${refCode}`;
      const textToCopy = `Regístrate en V+ Puntos con mi código ${refCode} y obtén beneficios. ${shareUrl}`;
      
      const copyToClipboardFallback = async () => {
        try {
          await navigator.clipboard.writeText(textToCopy);
          alert(`¡Código y enlace copiados al portapapeles!\n\nCompártelo con tus amigos para ganar puntos.`);
        } catch (e) {
          console.error("Error al copiar al portapapeles", e);
          const textArea = document.createElement("textarea");
          textArea.value = textToCopy;
          textArea.style.position = "fixed";
          textArea.style.opacity = "0";
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          try {
            document.execCommand("copy");
            alert(`¡Código y enlace copiados al portapapeles!\n\nCompártelo con tus amigos para ganar puntos.`);
          } catch (err) {
            alert(`Tu código es: ${refCode}\nEnlace: ${shareUrl}\nCópialo manualmente.`);
          }
          document.body.removeChild(textArea);
        }
      };
      
      try {
        if (navigator.share) {
          await navigator.share({
            title: "¡Únete a V+ Puntos!",
            text: `Regístrate en V+ Puntos con mi código ${refCode} y obtén beneficios.`,
            url: shareUrl
          });
        } else {
          await copyToClipboardFallback();
        }
      } catch (e) {
        if (e.name !== "AbortError") {
          console.error("Error al compartir", e);
          await copyToClipboardFallback();
        }
      }
      
      refBtn.innerHTML = `Código: ${refCode}`;
    });
  }
  
  // ==========================================
  // MARKETING & PROMOCIONES LOGIC
  // ==========================================
  
  // Marketing Users Management
  window.loadMarketingUsers = async () => {
    const tbody = document.getElementById("marketingUsersTableBody");
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 20px; color: rgba(255,255,255,0.5);">Cargando...</td></tr>`;
    try {
      const res = await fetch("/api/admin/marketing-users", { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al cargar");
      
      const usersList = data.marketingUsers || [];
      if (usersList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 20px; color: rgba(255,255,255,0.5);">No hay usuarios de marketing</td></tr>`;
        return;
      }
      
      tbody.innerHTML = "";
      usersList.forEach(u => {
        const tr = document.createElement("tr");
        tr.style.borderBottom = "1px solid rgba(255,255,255,0.05)";
        
        const statusText = u.isActive !== false ? `<span style="color: #22c55e; font-weight: 600;">Activo</span>` : `<span style="color: #ef4444; font-weight: 600;">Inactivo</span>`;
        const toggleText = u.isActive !== false ? "Desactivar" : "Activar";
        
        tr.innerHTML = `
          <td style="padding: 12px; color: #fff; font-size: 14px;">${u.name || "—"}</td>
          <td style="padding: 12px; color: #fff; font-size: 14px;">${u.username}</td>
          <td style="padding: 12px; color: #fff; font-size: 14px; text-align: center;">${statusText}</td>
          <td style="padding: 12px; text-align: right; display: flex; justify-content: flex-end; gap: 8px;">
            <button class="editBtn" style="background: rgba(59, 130, 246, 0.2); color: #3b82f6; padding: 6px 12px; font-size: 12px; border-radius: 6px; border: none; cursor: pointer;">Editar</button>
            <button class="toggleBtn" style="background: rgba(168, 162, 158, 0.2); color: #a8a29e; padding: 6px 12px; font-size: 12px; border-radius: 6px; border: none; cursor: pointer;">${toggleText}</button>
            <button class="delBtn" style="background: rgba(239, 68, 68, 0.2); color: #ef4444; padding: 6px 12px; font-size: 12px; border-radius: 6px; border: none; cursor: pointer;">Eliminar</button>
          </td>
        `;
        
        tr.querySelector(".editBtn").onclick = () => {
          document.getElementById("editPromoterId").value = u.id;
          document.getElementById("editPromoterName").value = u.name || "";
          document.getElementById("editPromoterModal").style.display = "flex";
          document.getElementById("editPromoterModal").setAttribute("aria-hidden", "false");
          document.getElementById("editPromoterResult").style.display = "none";
        };
        
        tr.querySelector(".toggleBtn").onclick = async () => {
          if (!confirm(`¿${toggleText} el promotor ${u.username}?`)) return;
          try {
            const res = await fetch(`/api/admin/marketing-users`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: u.id, isActive: u.isActive === false }),
              credentials: "include"
            });
            if (!res.ok) throw new Error("Error al cambiar estado");
            loadMarketingUsers();
          } catch (e) {
            alert(e.message);
          }
        };

        tr.querySelector(".delBtn").onclick = async () => {
          if (!confirm(`¿Eliminar usuario ${u.username}?`)) return;
          try {
            const res = await fetch(`/api/admin/marketing-users`, { 
              method: "DELETE", 
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: u.id }),
              credentials: "include" 
            });
            if (!res.ok) throw new Error("Error al eliminar");
            loadMarketingUsers();
          } catch (e) {
            alert(e.message);
          }
        };
        tbody.appendChild(tr);
      });
    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 20px; color: #ef4444;">Error al cargar: ${e.message}</td></tr>`;
    }
  };

  const editPromoterModal = document.getElementById("editPromoterModal");
  if (editPromoterModal) {
    document.getElementById("editPromoterCloseBtn").onclick = () => {
      editPromoterModal.style.display = "none";
      editPromoterModal.setAttribute("aria-hidden", "true");
    };
    
    document.getElementById("editPromoterForm").onsubmit = async (e) => {
      e.preventDefault();
      const id = document.getElementById("editPromoterId").value;
      const name = document.getElementById("editPromoterName").value;
      const btn = document.getElementById("editPromoterSubmitBtn");
      const resEl = document.getElementById("editPromoterResult");
      
      btn.disabled = true;
      resEl.style.display = "none";
      
      try {
        const res = await fetch("/api/admin/marketing-users", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, name }),
          credentials: "include"
        });
        if (!res.ok) throw new Error("Error al guardar cambios");
        
        editPromoterModal.style.display = "none";
        editPromoterModal.setAttribute("aria-hidden", "true");
        loadMarketingUsers();
      } catch (err) {
        resEl.textContent = err.message;
        resEl.className = "aResult aResult--error";
        resEl.style.display = "block";
      } finally {
        btn.disabled = false;
      }
    };
  }

  const mktForm = document.getElementById("adminMarketingUserForm");
  if (mktForm) {
    mktForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("mktUserName").value;
      const email = document.getElementById("mktUserEmail").value;
      const resEl = document.getElementById("mktUserFormResult");
      
      resEl.textContent = "Enviando invitación...";
      resEl.style.color = "#06b6d4";
      
      try {
        const res = await fetch("/api/admin/invite-marketing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email }),
          credentials: "include"
        });
        const data = await res.json();
        if (res.ok) {
          resEl.textContent = "Invitación enviada exitosamente.";
          resEl.style.color = "#10b981";
          mktForm.reset();
        } else {
          throw new Error(data.error);
        }
      } catch (err) {
        resEl.textContent = err.message || "Error al invitar";
        resEl.style.color = "#ef4444";
      }
    });
  }

  // Redeemed Promotions Management
  window.loadRedeemedPromotions = async () => {
    const tbody = document.getElementById("redeemedPromotionsTableBody");
    if (!tbody) return;

    try {
      const res = await fetch("/api/admin/redeemed-promotions", { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Error fetching redeemed promotions");
      const promotions = data.promotions || [];

      if (promotions.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 20px; color: var(--muted);">No hay promociones canjeadas</td></tr>`;
        return;
      }

      tbody.innerHTML = promotions.map(p => {
        const date = new Date(p.createdAt).toLocaleString('es-ES', { 
          day: '2-digit', month: '2-digit', year: 'numeric', 
          hour: '2-digit', minute: '2-digit' 
        });
        const statusText = p.deliveryStatus === 'delivered' ? 'Entregado' : 'Pendiente';
        const statusColor = p.deliveryStatus === 'delivered' ? '#10b981' : '#f59e0b';
        
        const clientDisplayName = p.clientName || 'Sin nombre';
        const clientDisplayCedula = p.clientCedula ? `C.I: ${p.clientCedula}` : '';
        
        return `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 13px; color: #fff;">
            <td style="padding: 12px; font-weight: 600; color: #fff;">#${p.orderNumber || 'N/A'}</td>
            <td style="padding: 12px; color: rgba(255,255,255,0.7);">${date}</td>
            <td style="padding: 12px; color: #fff;">
              <div style="font-weight: 600; color: #fff;">${clientDisplayName}</div>
              ${clientDisplayCedula ? `<div style="font-size: 11px; color: rgba(255,255,255,0.55); margin-top: 2px;">${clientDisplayCedula}</div>` : ''}
            </td>
            <td style="padding: 12px; color: #fff; font-weight: 500;">
              ${String(p.description || '').replace('Canje de promoción: ', '') || 'Promoción'}
            </td>
            <td style="padding: 12px; text-align: center;">
              <span style="background: ${statusColor}20; color: ${statusColor}; padding: 4px 8px; border-radius: 4px; font-weight: 600; font-size: 11px; text-transform: uppercase;">
                ${statusText}
              </span>
            </td>
            <td style="padding: 12px; text-align: right;">
              <div style="display: flex; gap: 6px; justify-content: flex-end;">
                ${p.deliveryStatus !== 'delivered' ? `
                  <button class="aBtn" onclick="markRedemptionDelivered('${p.id}')" style="background: rgba(16, 185, 129, 0.1); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.2); padding: 6px 10px; font-size: 11px; border-radius: 6px; cursor: pointer;">
                    Entregar
                  </button>
                ` : ''}
                <button class="aBtn" onclick="deleteRedemption('${p.id}')" style="background: rgba(239, 68, 68, 0.1); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.2); padding: 6px 10px; font-size: 11px; border-radius: 6px; cursor: pointer;">
                  Eliminar
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    } catch (err) {
      console.error(err);
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 20px; color: #ef4444;">Error cargando promociones canjeadas: ${err.message}</td></tr>`;
    }
  };

  window.markRedemptionDelivered = async (id) => {
    if (!confirm("¿Marcar esta promoción como entregada al cliente?")) return;
    
    try {
      const res = await fetch("/api/admin/redeemed-promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: 'deliver' }),
        credentials: "include"
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al actualizar");
      
      loadRedeemedPromotions();
    } catch (err) {
      alert(err.message);
    }
  };

  window.deleteRedemption = async (id) => {
    const refund = window.confirm("¿Deseas reembolsar los puntos al cliente por esta promoción?");
    const password = window.prompt("Introduce tu CLAVE DE ADMINISTRADOR para confirmar la eliminación:");
    
    if (password === null) return;
    if (!password.trim()) {
      alert("Debes ingresar la clave.");
      return;
    }
    
    try {
      const res = await fetch(`/api/admin/redeemed-promotions?id=${id}&password=${encodeURIComponent(password.trim())}&refund=${refund}`, {
        method: "DELETE",
        credentials: "include"
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al eliminar");
      
      alert(data.message || "Promoción eliminada exitosamente.");
      loadRedeemedPromotions();
    } catch (err) {
      alert(err.message);
    }
  };


  // Promotions Management (Admin/Marketing)
  window.loadPromotionsAdmin = async () => {
    const list = document.getElementById("promotionsListAdmin");
    if (!list) return;
    list.innerHTML = `<div style="color: rgba(255,255,255,0.5);">Cargando...</div>`;
    
    try {
      const res = await fetch("/api/admin/promotions", { credentials: "include" });
      const promos = await res.json();
      
      if (!res.ok) throw new Error(promos.error || "Error al cargar");
      
      if (promos.length === 0) {
        list.innerHTML = `<div style="color: rgba(255,255,255,0.5);">No hay promociones activas.</div>`;
        return;
      }
      
      list.innerHTML = "";
      promos.forEach(p => {
        const card = document.createElement("div");
        card.style.cssText = "background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; overflow: hidden; display: flex; flex-direction: column;";
        
        card.innerHTML = `
          <div style="height: 150px; background: #000; display: flex; align-items: center; justify-content: center; overflow: hidden;">
            <img src="${p.imageBase64}" alt="${p.title}" style="width: 100%; height: 100%; object-fit: cover;">
          </div>
          <div style="padding: 15px; flex: 1; display: flex; flex-direction: column;">
            <h4 style="margin: 0 0 5px 0; color: #fff; font-size: 16px;">${p.title}</h4>
            <p style="margin: 0 0 15px 0; color: rgba(255,255,255,0.6); font-size: 13px; flex: 1;">${p.description || ""}</p>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="color: #06b6d4; font-weight: bold; font-size: 15px;">${p.pointsCost} Pts</span>
              <button class="aBtn" style="background: rgba(239, 68, 68, 0.2); color: #ef4444; border: none; border-radius: 6px; padding: 6px 12px; font-size: 12px; cursor: pointer;">Eliminar</button>
            </div>
          </div>
        `;
        
        const delBtn = card.querySelector("button");
        delBtn.onclick = async () => {
          if (!confirm("¿Eliminar esta promoción?")) return;
          try {
            await fetch(`/api/admin/promotions?id=${p.id}`, { method: "DELETE", credentials: "include" });
            loadPromotionsAdmin();
          } catch (e) {
            alert("Error al eliminar");
          }
        };
        list.appendChild(card);
      });
    } catch (e) {
      list.innerHTML = `<div style="color: #ef4444;">Error: ${e.message}</div>`;
    }
  };

  const promoForm = document.getElementById("adminPromotionForm");
  if (promoForm) {
    promoForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = document.getElementById("promoTitle").value;
      const desc = document.getElementById("promoDescription").value;
      const points = parseInt(document.getElementById("promoPoints").value, 10);
      const fileInput = document.getElementById("promoImage");
      const resEl = document.getElementById("promoFormResult");
      
      if (!fileInput.files[0]) return;
      
      resEl.textContent = "Procesando imagen...";
      resEl.style.color = "#06b6d4";
      
      const file = fileInput.files[0];
      const reader = new FileReader();
      
      reader.onload = async (ev) => {
        const base64 = ev.target.result;
        resEl.textContent = "Subiendo...";
        try {
          const res = await fetch("/api/admin/promotions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title,
              description: desc,
              pointsCost: points,
              imageBase64: base64
            }),
            credentials: "include"
          });
          const data = await res.json();
          if (res.ok) {
            resEl.textContent = "Promoción creada exitosamente.";
            resEl.style.color = "#10b981";
            promoForm.reset();
            loadPromotionsAdmin();
          } else {
            throw new Error(data.error);
          }
        } catch (err) {
          resEl.textContent = err.message || "Error al subir";
          resEl.style.color = "#ef4444";
        }
      };
      reader.readAsDataURL(file);
    });
  }

  // Client Promotions Modal Logic
  const profilePromocionesBtn = document.getElementById("profilePromocionesBtn");
  const promotionsView = document.getElementById("promotionsView");
  const promotionsBackBtn = document.getElementById("promotionsBackBtn");
  const promotionsListClientContainer = document.getElementById("promotionsListClientContainer");

  // Track countdown intervals so we can clear them
  let promoCountdownIntervals = [];

  const closePromotionsView = () => {
    if (!promotionsView) return;
    promoCountdownIntervals.forEach(id => clearInterval(id));
    promoCountdownIntervals = [];
    promotionsView.style.display = "none";
    promotionsView.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  };

  const formatCountdown = (ms) => {
    if (ms <= 0) return { label: "Expirado", cls: "promo-expired" };
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    if (d > 0) return { label: `⏱ ${d}d ${h}h ${m}m`, cls: d < 2 ? "promo-urgent" : "promo-soon" };
    if (h > 0) return { label: `⏱ ${h}h ${m}m ${s}s`, cls: "promo-urgent" };
    return { label: `⏱ ${m}m ${s}s`, cls: "promo-critical" };
  };

  const formatStartCountdown = (ms) => {
    if (ms <= 0) return null;
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    if (d > 0) return `⏳ Sale en ${d}d ${h}h ${m}m`;
    if (h > 0) return `⏳ Sale en ${h}h ${m}m ${s}s`;
    return `⏳ Sale en ${m}m ${s}s`;
  };

  let allClientPromotions = [];
  let currentPromoClientTab = "active";

  const getPromotionCategory = (p, now = Date.now()) => {
    if (p.startsAt && new Date(p.startsAt).getTime() > now) return "upcoming";
    if (p.expiresAt && new Date(p.expiresAt).getTime() <= now) return "expired";
    if (p.units !== undefined && Number(p.units) <= 0) return "sold_out";
    return "active";
  };

  const updatePromoTabCounts = () => {
    const now = Date.now();
    const counts = { active: 0, upcoming: 0, sold_out: 0, expired: 0 };
    allClientPromotions.forEach(p => {
      const cat = getPromotionCategory(p, now);
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setEl("promoTabCountActive", counts.active);
    setEl("promoTabCountUpcoming", counts.upcoming);
    setEl("promoTabCountSoldOut", counts.sold_out);
    setEl("promoTabCountExpired", counts.expired);
  };

  const renderPromotionCard = (p, container) => {
    const now = Date.now();
    const category = getPromotionCategory(p, now);

    const card = document.createElement("div");
    card.setAttribute("role", "button");
    card.className = `promoCardItem promoCardItem--${category}`;

    const hasStartSchedule = category === "upcoming";
    const hasActiveExpiry = category === "active" && Boolean(p.expiresAt);
    const hasTimer = hasStartSchedule || hasActiveExpiry;
    const countdownId = `promo-cd-${p.id}`;
    const badgeId = `promo-badge-${p.id}`;

    let badgeHtml = "";
    let imgFilter = "";
    let footerMetaHtml = "";

    if (category === "upcoming") {
      imgFilter = "filter: brightness(0.85);";
      badgeHtml = `
        <div id="${badgeId}" style="display:inline-flex; position:absolute; top:10px; left:10px; background:linear-gradient(135deg, rgba(124,58,237,0.95), rgba(8,145,178,0.95)); backdrop-filter:blur(8px); color:#fff; font-size:10px; font-weight:800; padding:5px 10px; border-radius:999px; letter-spacing:0.05em; text-transform:uppercase; box-shadow:0 4px 12px rgba(0,0,0,0.4); align-items:center; gap:4px;">
          🗓 Próximamente
        </div>`;
      footerMetaHtml = `<div id="${countdownId}" style="font-size:11px; font-weight:700; color:#c4b5fd; letter-spacing:0.01em;"></div>`;
    } else if (category === "sold_out") {
      imgFilter = "filter: grayscale(0.35) brightness(0.82);";
      badgeHtml = `
        <div id="${badgeId}" style="display:inline-flex; position:absolute; top:10px; left:10px; background:rgba(245,158,11,0.92); backdrop-filter:blur(8px); color:#09090b; font-size:10px; font-weight:800; padding:5px 10px; border-radius:999px; letter-spacing:0.05em; text-transform:uppercase; box-shadow:0 4px 12px rgba(0,0,0,0.4); align-items:center; gap:4px;">
          📦 Agotada
        </div>`;
      footerMetaHtml = `<div style="font-size:11px; font-weight:600; color:#fbbf24; display:flex; align-items:center; gap:4px;">💬 Ver y dejar opiniones</div>`;
    } else if (category === "expired") {
      imgFilter = "filter: grayscale(0.55) brightness(0.75);";
      const expDateStr = p.expiresAt ? new Date(p.expiresAt).toLocaleDateString("es-VE", { day: "2-digit", month: "short" }) : "";
      badgeHtml = `
        <div id="${badgeId}" style="display:inline-flex; position:absolute; top:10px; left:10px; background:rgba(100,116,139,0.92); backdrop-filter:blur(8px); color:#fff; font-size:10px; font-weight:800; padding:5px 10px; border-radius:999px; letter-spacing:0.05em; text-transform:uppercase; box-shadow:0 4px 12px rgba(0,0,0,0.4); align-items:center; gap:4px;">
          ⌛ Vencida
        </div>`;
      footerMetaHtml = `<div style="font-size:11px; font-weight:600; color:#94a3b8; display:flex; align-items:center; justify-content:space-between; gap:4px;"><span>${expDateStr ? `Finalizó ${expDateStr}` : 'Finalizada'}</span><span style="color:#38bdf8;">💬 Opiniones</span></div>`;
    } else {
      // active
      const stockText = p.units !== undefined ? `${p.units} disp.` : "Disponible";
      badgeHtml = `
        <div id="${badgeId}" style="display:inline-flex; position:absolute; top:10px; left:10px; background:rgba(16,185,129,0.9); backdrop-filter:blur(8px); color:#fff; font-size:10px; font-weight:800; padding:4px 9px; border-radius:999px; letter-spacing:0.04em; text-transform:uppercase; box-shadow:0 4px 12px rgba(0,0,0,0.35); align-items:center; gap:4px;">
          ● ${stockText}
        </div>`;
      footerMetaHtml = hasActiveExpiry
        ? `<div id="${countdownId}" style="font-size:11px; font-weight:600; letter-spacing:0.02em;"></div>`
        : `<div style="font-size:11px; font-weight:600; color:#10b981;">✨ Disponible para canje</div>`;
    }

    card.innerHTML = `
      <div style="position: relative; aspect-ratio: 1 / 1; width: 100%; background: #000; overflow: hidden;">
        <img src="${p.image}" alt="${p.title}"
          style="width:100%; height:100%; object-fit:cover; display:block; transition: transform 0.4s; ${imgFilter}"
          loading="lazy"
        />
        ${badgeHtml}
      </div>
      <div style="padding: 12px; display: flex; flex-direction: column; gap: 8px; flex: 1; justify-content: space-between;">
        <span style="font-size:14.5px; font-weight:800; color:#fff; line-height:1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${p.title}</span>
        
        <div style="display: flex; flex-direction: column; gap: 5px;">
          <div style="display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap;">
            ${p.realPrice ? `<span style="color:rgba(255,255,255,0.38); font-weight:600; font-size:11px; text-decoration: line-through;">${Number(p.realPrice).toLocaleString("es-VE")} Pts</span>` : ''}
            <span style="color:${category === 'expired' ? '#94a3b8' : '#06b6d4'}; font-weight:800; font-size:14px;">
              ${Number(p.points).toLocaleString("es-VE")} Pts
            </span>
          </div>
          ${footerMetaHtml}
        </div>
      </div>
    `;

    card.addEventListener("click", () => openPromoDetailsModal(p));
    container.appendChild(card);

    if (hasTimer) {
      const el = document.getElementById(countdownId);
      if (el) {
        const tick = () => {
          const currentNow = Date.now();
          if (hasStartSchedule) {
            const diff = new Date(p.startsAt).getTime() - currentNow;
            if (diff <= 0) {
              updatePromoTabCounts();
              renderPromotionsByTab(currentPromoClientTab);
              return;
            }
            el.textContent = formatStartCountdown(diff) || "";
            el.style.color = "#c4b5fd";
          } else if (hasActiveExpiry) {
            const diff = new Date(p.expiresAt).getTime() - currentNow;
            if (diff <= 0) {
              updatePromoTabCounts();
              renderPromotionsByTab(currentPromoClientTab);
              return;
            }
            const { label, cls } = formatCountdown(diff);
            el.textContent = label;
            el.style.color = cls === "promo-critical" ? "#ef4444"
              : cls === "promo-urgent" ? "#f59e0b"
              : cls === "promo-soon" ? "#fbbf24"
              : "rgba(255,255,255,0.55)";
          }
        };
        tick();
        promoCountdownIntervals.push(setInterval(tick, 1000));
      }
    }
  };

  const renderPromotionsByTab = (tabName) => {
    currentPromoClientTab = tabName;
    promoCountdownIntervals.forEach(id => clearInterval(id));
    promoCountdownIntervals = [];

    const tabsContainer = document.getElementById("promotionsClientTabs");
    if (tabsContainer) {
      tabsContainer.querySelectorAll(".promoTabBtn").forEach(btn => {
        const isCurrent = btn.getAttribute("data-tab") === tabName;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-selected", isCurrent ? "true" : "false");
      });
    }

    const bannerEl = document.getElementById("promotionsTabBanner");
    const bannerTextEl = document.getElementById("promotionsTabBannerText");
    const tabBannerInfo = {
      active: { icon: "✨", text: "Disponibles para canje inmediato con tus puntos." },
      upcoming: { icon: "🗓", text: "Promociones programadas que se habilitarán próximamente." },
      sold_out: { icon: "📦", text: "Promociones sin stock · Toca cualquiera para ver o dejar opiniones." },
      expired: { icon: "⌛", text: "Promociones finalizadas · Toca cualquiera para ver o dejar opiniones." }
    };
    if (bannerEl && bannerTextEl && tabBannerInfo[tabName]) {
      bannerEl.firstElementChild.textContent = tabBannerInfo[tabName].icon;
      bannerTextEl.textContent = tabBannerInfo[tabName].text;
    }

    if (!promotionsListClientContainer) return;
    const now = Date.now();
    const filtered = allClientPromotions.filter(p => getPromotionCategory(p, now) === tabName);

    if (filtered.length === 0) {
      const emptyStates = {
        active: {
          icon: "🏷️",
          title: "No hay promociones activas en este momento",
          sub: "Revisa las pestañas de Próximamente, Agotadas o Vencidas."
        },
        upcoming: {
          icon: "🗓️",
          title: "No hay promociones programadas",
          sub: "Cuando se programen próximos lanzamientos aparecerán aquí."
        },
        sold_out: {
          icon: "📦",
          title: "No hay promociones agotadas",
          sub: "Las promociones que agoten su inventario se mostrarán en esta sección."
        },
        expired: {
          icon: "⌛",
          title: "No hay promociones vencidas",
          sub: "El historial de promociones finalizadas aparecerá aquí."
        }
      };
      const st = emptyStates[tabName] || emptyStates.active;
      promotionsListClientContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: rgba(255,255,255,0.02); border: 1px dashed rgba(255,255,255,0.08); border-radius: 18px;">
          <div style="font-size: 42px; margin-bottom: 12px;">${st.icon}</div>
          <p style="font-size: 15px; font-weight: 700; color: rgba(255,255,255,0.85); margin: 0 0 6px;">${st.title}</p>
          <p style="font-size: 12.5px; color: rgba(255,255,255,0.45); margin: 0;">${st.sub}</p>
        </div>`;
      return;
    }

    promotionsListClientContainer.innerHTML = "";
    filtered.forEach(p => renderPromotionCard(p, promotionsListClientContainer));
  };

  const promoTabsBarEl = document.getElementById("promotionsClientTabs");
  if (promoTabsBarEl) {
    promoTabsBarEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".promoTabBtn");
      if (!btn) return;
      const tab = btn.getAttribute("data-tab");
      if (tab && tab !== currentPromoClientTab) {
        renderPromotionsByTab(tab);
      }
    });
  }

  let currentSelectedPromo = null;
  let pdDetailsCountdownInterval = null;
  const promoDetailsView = document.getElementById("promoDetailsView");
  const pdCloseBtn = document.getElementById("pdCloseBtn");
  const pdRequestBtn = document.getElementById("pdRequestBtn");

  const setPromoResult = (el, type, msg) => {
    if (!el) return;
    el.className = "aResult" + (type ? ` aResult--${type}` : "");
    el.textContent = msg;
  };

  const closePromoDetailsModal = () => {
    if (pdDetailsCountdownInterval) {
      clearInterval(pdDetailsCountdownInterval);
      pdDetailsCountdownInterval = null;
    }
    if (!promoDetailsView) return;
    promoDetailsView.style.display = "none";
    promoDetailsView.setAttribute("aria-hidden", "true");
    currentSelectedPromo = null;
  };

  if (pdCloseBtn) pdCloseBtn.addEventListener("click", closePromoDetailsModal);

  const pdImageEl = document.getElementById("pdImage");
  if (pdImageEl) {
    pdImageEl.style.cursor = "pointer";
    pdImageEl.addEventListener("click", () => {
      if (!pdImageEl.src) return;
      const promoModal = document.getElementById("promoModal");
      const promoImg = document.getElementById("promoModalImage");
      if (promoModal && promoImg) {
        promoImg.src = pdImageEl.src;
        promoModal.classList.add("promoModal--active");
        promoModal.setAttribute("aria-hidden", "false");
        
        const hidePromo = () => {
          promoModal.classList.remove("promoModal--active");
          promoModal.setAttribute("aria-hidden", "true");
        };
        const closeBtn = document.getElementById("promoModalCloseBtn");
        if (closeBtn) closeBtn.onclick = hidePromo;
        const backdrop = document.getElementById("promoModalBackdrop");
        if (backdrop) backdrop.onclick = hidePromo;
      }
    });
  }

  let currentPromoQty = 1;

  const updateQtyUi = () => {
    const pdQtyValue = document.getElementById("pdQtyValue");
    const pdTotalPoints = document.getElementById("pdTotalPoints");
    const pdTotalPointsContainer = document.getElementById("pdTotalPointsContainer");
    if (pdQtyValue) pdQtyValue.textContent = currentPromoQty;
    if (currentSelectedPromo && pdTotalPoints) {
      const total = (currentSelectedPromo.points || 0) * currentPromoQty;
      pdTotalPoints.textContent = `${total.toLocaleString("es-VE")} Pts`;
      if (pdTotalPointsContainer) {
        pdTotalPointsContainer.style.display = currentPromoQty > 1 ? "block" : "none";
      }
    }
  };

  const openPromoDetailsModal = window.openPromoDetailsModal = (p) => {
    try {
      let view = promoDetailsView || document.getElementById("promoDetailsView");
      if (!view) {
        alert("La aplicación se actualizó. Por favor cierra la app por completo y vuelve a abrirla.");
        return;
      }
      currentSelectedPromo = p;
      
      document.getElementById("pdImage").src = p.image || "";
      document.getElementById("pdTitle").textContent = p.title || "Sin título";
      document.getElementById("pdDesc").textContent = p.description || "";
      
      const pointsHtml = p.realPrice ? `<span style="font-size:14px; color:rgba(255,255,255,0.5); text-decoration:line-through; margin-right:6px;">${Number(p.realPrice).toLocaleString("es-VE")} Pts</span>${Number(p.points).toLocaleString("es-VE")} Pts` : `${Number(p.points).toLocaleString("es-VE")} Pts`;
      document.getElementById("pdPoints").innerHTML = pointsHtml;
      
      const unitsEl = document.getElementById("pdUnits");
      if (p.units !== undefined) {
        unitsEl.textContent = `${p.units} ${p.units === 1 ? 'disponible' : 'disponibles'}`;
        unitsEl.style.display = "inline-flex";
        unitsEl.style.color = p.units > 0 ? "#10b981" : "#ef4444";
        unitsEl.style.background = p.units > 0 ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)";
        if (p.units <= 0) unitsEl.textContent = "Agotado";
      } else {
        unitsEl.style.display = "none";
      }

      const expiresEl = document.getElementById("pdExpires");
      if (p.expiresAt) {
        const d = new Date(p.expiresAt);
        expiresEl.textContent = `Válido hasta: ${d.toLocaleDateString("es-VE")}`;
        expiresEl.style.display = "inline-flex";
      } else {
        expiresEl.style.display = "none";
      }

      const startsAtEl = document.getElementById("pdStartsAt");
      if (pdDetailsCountdownInterval) {
        clearInterval(pdDetailsCountdownInterval);
        pdDetailsCountdownInterval = null;
      }

      const branchEl = document.getElementById("pdBranch");
      branchEl.style.display = "none";

      const selectContainer = document.getElementById("pdBranchSelectContainer");
      const branchSelect = document.getElementById("pdBranchSelect");
      if (p.branch && selectContainer && branchSelect) {
        const branches = p.branch.split(',').map(b => b.trim().toUpperCase()).filter(b => b);
        if (branches.length > 0) {
          let optionsHtml = `<option value="" disabled selected>SELECCIONE UNA SEDE</option>`;
          branches.forEach(b => {
            optionsHtml += `<option value="${b}">${b}</option>`;
          });
          branchSelect.innerHTML = optionsHtml;
          selectContainer.style.display = "block";
        } else {
          selectContainer.style.display = "none";
        }
      } else if (selectContainer) {
        selectContainer.style.display = "none";
      }
      
      currentPromoQty = 1;
      updateQtyUi();

      setPromoResult(document.getElementById("pdResult"), "", "");
      
      // Reset OTP UI
      document.getElementById("pdOtpContainer").style.display = "none";
      document.getElementById("pdOtpInput").value = "";
      document.getElementById("pdRequestBtn").style.display = "flex";
      
      const pdRequestBtnLocal = document.getElementById("pdRequestBtn");
      const qtyContainerEl = document.getElementById("pdQuantityContainer");
      const totalPtsContainerEl = document.getElementById("pdTotalPointsContainer");
      const hasValidBranches = Boolean(p.branch && p.branch.split(',').map(b => b.trim()).filter(Boolean).length > 0);

      const applyPromoAvailabilityState = () => {
        const now = Date.now();
        const isScheduledNow = Boolean(p.startsAt && new Date(p.startsAt).getTime() > now);
        const isExpiredNow = Boolean(!isScheduledNow && p.expiresAt && new Date(p.expiresAt).getTime() <= now);
        const isSoldOutNow = Boolean(!isScheduledNow && !isExpiredNow && p.units !== undefined && Number(p.units) <= 0);
        const canPurchase = !isScheduledNow && !isExpiredNow && !isSoldOutNow;

        if (startsAtEl) {
          if (isScheduledNow) {
            const startDateStr = new Date(p.startsAt).toLocaleString("es-VE", {
              day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
            });
            const cdText = formatStartCountdown(new Date(p.startsAt).getTime() - now) || "";
            startsAtEl.textContent = `🗓 Disponible el ${startDateStr} (${cdText.replace('⏳ ', '')})`;
            startsAtEl.style.display = "inline-flex";
          } else {
            startsAtEl.style.display = "none";
          }
        }

        if (expiresEl && p.expiresAt) {
          const d = new Date(p.expiresAt);
          if (isExpiredNow) {
            expiresEl.textContent = `⌛ Finalizó el: ${d.toLocaleDateString("es-VE")}`;
            expiresEl.style.color = "#f87171";
            expiresEl.style.background = "rgba(239, 68, 68, 0.15)";
          } else {
            expiresEl.textContent = `Válido hasta: ${d.toLocaleDateString("es-VE")}`;
            expiresEl.style.color = "#f59e0b";
            expiresEl.style.background = "rgba(245, 158, 11, 0.15)";
          }
          expiresEl.style.display = "inline-flex";
        }

        if (selectContainer) {
          selectContainer.style.display = (canPurchase && hasValidBranches) ? "block" : "none";
        }
        if (qtyContainerEl) {
          qtyContainerEl.style.display = canPurchase ? "flex" : "none";
        }
        if (totalPtsContainerEl && !canPurchase) {
          totalPtsContainerEl.style.display = "none";
        }

        if (pdRequestBtnLocal) {
          if (isScheduledNow) {
            const cdText = formatStartCountdown(new Date(p.startsAt).getTime() - now) || "Próximamente";
            pdRequestBtnLocal.disabled = true;
            pdRequestBtnLocal.innerHTML = `🔒 PRÓXIMAMENTE · ${cdText.replace('⏳ ', '')}`;
            pdRequestBtnLocal.style.opacity = "0.65";
          } else if (isExpiredNow) {
            pdRequestBtnLocal.disabled = true;
            pdRequestBtnLocal.innerHTML = `⌛ PROMOCIÓN VENCIDA`;
            pdRequestBtnLocal.style.opacity = "0.55";
          } else if (isSoldOutNow) {
            pdRequestBtnLocal.disabled = true;
            pdRequestBtnLocal.innerHTML = `📦 PROMOCIÓN AGOTADA`;
            pdRequestBtnLocal.style.opacity = "0.55";
          } else {
            pdRequestBtnLocal.disabled = false;
            pdRequestBtnLocal.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> COMPRAR`;
            pdRequestBtnLocal.style.opacity = "1";
          }
        }
      };

      applyPromoAvailabilityState();
      if (p.startsAt && new Date(p.startsAt).getTime() > Date.now()) {
        pdDetailsCountdownInterval = setInterval(() => {
          applyPromoAvailabilityState();
          if (new Date(p.startsAt).getTime() <= Date.now() && pdDetailsCountdownInterval) {
            clearInterval(pdDetailsCountdownInterval);
            pdDetailsCountdownInterval = null;
          }
        }, 1000);
      }

      // Cargar comentarios de la promoción
      if (typeof loadPromoComments === "function") {
        loadPromoComments(p.id);
      }
      
      // Auto-completar nombre si existe en la tarjeta del cliente
      const nameField = document.getElementById("pdCommentUserName");
      if (nameField) {
        let clientName = "";
        const cNameEl = document.getElementById("clientName");
        if (cNameEl && cNameEl.textContent && cNameEl.textContent !== "Cargando...") {
          clientName = cNameEl.textContent.trim();
        } else if (typeof clientDataCache !== 'undefined' && clientDataCache?.nombre) {
          clientName = clientDataCache.nombre;
        }
        nameField.value = clientName || "";
      }

      const commentInput = document.getElementById("pdCommentText");
      if (commentInput) commentInput.value = "";
      const commentResEl = document.getElementById("pdCommentResult");
      if (commentResEl) commentResEl.textContent = "";
      
      selectedRating = 5;
      const starsContainer = document.getElementById("pdRatingStars");
      if (starsContainer) {
        starsContainer.querySelectorAll(".pdStar").forEach(s => {
          s.classList.add("is-active");
          s.classList.remove("is-hover");
        });
      }

      view.style.display = "flex";
      view.setAttribute("aria-hidden", "false");
    } catch (err) {
      alert("Error al abrir detalles: " + err.message);
    }
  };

  // ── Promotion Comments & Feedback Logic ──
  let selectedRating = 5;
  const initPromoRatingStars = () => {
    const starsContainer = document.getElementById("pdRatingStars");
    if (!starsContainer) return;
    const stars = starsContainer.querySelectorAll(".pdStar");

    const updateStarsVisual = (val, isHover = false) => {
      stars.forEach(s => {
        const starVal = parseInt(s.getAttribute("data-val"), 10);
        if (isHover) {
          s.classList.toggle("is-hover", starVal <= val);
        } else {
          s.classList.toggle("is-active", starVal <= val);
          s.classList.remove("is-hover");
        }
      });
    };

    stars.forEach(s => {
      s.addEventListener("mouseenter", () => {
        const val = parseInt(s.getAttribute("data-val"), 10);
        updateStarsVisual(val, true);
      });
      s.addEventListener("click", () => {
        selectedRating = parseInt(s.getAttribute("data-val"), 10);
        updateStarsVisual(selectedRating, false);
      });
    });

    starsContainer.addEventListener("mouseleave", () => {
      updateStarsVisual(selectedRating, false);
    });
  };

  const loadPromoComments = async (promoId) => {
    const listEl = document.getElementById("pdCommentsList");
    const countEl = document.getElementById("pdCommentsCount");
    const avgEl = document.getElementById("pdCommentsAvg");
    if (!listEl) return;

    listEl.innerHTML = `<div style="text-align:center; padding:16px; font-size:13px; color:rgba(255,255,255,0.4);">Cargando opiniones...</div>`;

    try {
      const res = await fetch(`/api/client/promotion-comments?promotionId=${encodeURIComponent(promoId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al cargar comentarios");

      const comments = data.comments || [];
      const stats = data.stats || { total: 0, averageRating: 5.0 };

      if (countEl) countEl.textContent = `${stats.total} ${stats.total === 1 ? 'opinión' : 'opiniones'}`;
      if (avgEl) avgEl.textContent = `★ ${stats.averageRating.toFixed(1)}`;

      if (comments.length === 0) {
        listEl.innerHTML = `
          <div style="text-align: center; padding: 24px 16px; background: rgba(255,255,255,0.02); border-radius: 14px; border: 1px dashed rgba(255,255,255,0.08);">
            <div style="font-size: 24px; margin-bottom: 6px;">💬</div>
            <div style="font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.7);">Aún no hay opiniones</div>
            <div style="font-size: 12px; color: rgba(255,255,255,0.4); margin-top: 2px;">¡Sé el primero en compartir tu experiencia!</div>
          </div>
        `;
        return;
      }

      listEl.innerHTML = comments.map(c => {
        const initials = (c.userName || "C").slice(0, 2).toUpperCase();
        const dateStr = c.createdAt ? new Date(c.createdAt).toLocaleDateString("es-VE", { day: "2-digit", month: "short", year: "numeric" }) : "";
        const starsStr = "★".repeat(c.rating || 5) + "☆".repeat(Math.max(0, 5 - (c.rating || 5)));
        
        return `
          <div class="pdCommentCard">
            <div class="pdCommentHeader">
              <div class="pdCommentUser">
                <div class="pdCommentAvatar">${initials}</div>
                <div>
                  <div class="pdCommentName">${c.userName || "Cliente"}</div>
                  <div class="pdCommentStars">${starsStr}</div>
                </div>
              </div>
              <div class="pdCommentDate">${dateStr}</div>
            </div>
            <div class="pdCommentText">${c.comment || ""}</div>
          </div>
        `;
      }).join("");

    } catch (err) {
      listEl.innerHTML = `<div style="text-align:center; padding:12px; font-size:12px; color:#ef4444;">Error al cargar opiniones.</div>`;
    }
  };

  const setupPromoCommentSubmission = () => {
    const submitBtn = document.getElementById("pdCommentSubmitBtn");
    const commentInput = document.getElementById("pdCommentText");
    const nameInput = document.getElementById("pdCommentUserName");
    const resultEl = document.getElementById("pdCommentResult");

    if (!submitBtn || !commentInput) return;

    submitBtn.addEventListener("click", async () => {
      if (!currentSelectedPromo) return;
      const text = commentInput.value.trim();
      const userName = nameInput ? nameInput.value.trim() : "";

      if (!text || text.length < 2) {
        if (resultEl) {
          resultEl.style.color = "#ef4444";
          resultEl.textContent = "Por favor escribe un comentario.";
        }
        commentInput.focus();
        return;
      }

      submitBtn.disabled = true;
      if (resultEl) {
        resultEl.style.color = "#06b6d4";
        resultEl.textContent = "Publicando opinión...";
      }

      try {
        let tk = new URLSearchParams(window.location.search).get("token") || new URLSearchParams(window.location.search).get("t");
        if (!tk && window.location.pathname.startsWith("/card/")) {
          tk = decodeURIComponent(window.location.pathname.slice(6));
        }

        const res = await fetch("/api/client/promotion-comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            promotionId: currentSelectedPromo.id,
            comment: text,
            rating: selectedRating,
            userName,
            token: tk || ""
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Error al publicar");

        if (resultEl) {
          resultEl.style.color = "#10b981";
          resultEl.textContent = "¡Gracias por tu opinión!";
        }
        commentInput.value = "";
        
        // Reload comments
        await loadPromoComments(currentSelectedPromo.id);

        setTimeout(() => {
          if (resultEl) resultEl.textContent = "";
        }, 3000);

      } catch (err) {
        if (resultEl) {
          resultEl.style.color = "#ef4444";
          resultEl.textContent = err.message || "Error al publicar comentario";
        }
      } finally {
        submitBtn.disabled = false;
      }
    });
  };

  initPromoRatingStars();
  setupPromoCommentSubmission();

  if (document.getElementById("pdQtyMinus")) {
    document.getElementById("pdQtyMinus").addEventListener("click", () => {
      if (currentPromoQty > 1) {
        currentPromoQty--;
        updateQtyUi();
      }
    });
  }

  if (document.getElementById("pdQtyPlus")) {
    document.getElementById("pdQtyPlus").addEventListener("click", () => {
      if (!currentSelectedPromo) return;
      let maxAllowed = currentSelectedPromo.units || 1;
      if (currentSelectedPromo.maxPerUser && currentSelectedPromo.maxPerUser > 0) {
        maxAllowed = Math.min(maxAllowed, currentSelectedPromo.maxPerUser);
      }
      if (typeof clientDataCache !== 'undefined' && clientDataCache) {
         const clientPoints = clientDataCache.totalPoints || 0;
         const maxAffordable = Math.floor(clientPoints / (currentSelectedPromo.points || 1));
         maxAllowed = Math.min(maxAllowed, maxAffordable);
      }
      if (currentPromoQty < maxAllowed) {
        currentPromoQty++;
        updateQtyUi();
      }
    });
  }

  if (pdRequestBtn) {
    pdRequestBtn.addEventListener("click", async () => {
      if (!currentSelectedPromo) return;
      const resEl = document.getElementById("pdResult");
      if (currentSelectedPromo.startsAt && new Date(currentSelectedPromo.startsAt).getTime() > Date.now()) {
        setPromoResult(resEl, "err", "Esta promoción aún no está disponible para canje.");
        return;
      }
      if (currentSelectedPromo.expiresAt && new Date(currentSelectedPromo.expiresAt).getTime() <= Date.now()) {
        setPromoResult(resEl, "err", "Esta promoción ya ha expirado.");
        return;
      }
      if (currentSelectedPromo.units !== undefined && Number(currentSelectedPromo.units) <= 0) {
        setPromoResult(resEl, "err", "Esta promoción se encuentra agotada.");
        return;
      }
      
      const selectContainer = document.getElementById("pdBranchSelectContainer");
      const branchSelect = document.getElementById("pdBranchSelect");
      if (selectContainer && selectContainer.style.display !== "none") {
        if (!branchSelect.value) {
          setPromoResult(resEl, "err", "Por favor seleccione una sede de retiro.");
          return;
        }
      }

      const otpContainer = document.getElementById("pdOtpContainer");
      const otpInput = document.getElementById("pdOtpInput");
      
      pdRequestBtn.disabled = true;
      setPromoResult(resEl, "info", "Solicitando código de validación...");
      
      try {
        let tk = new URLSearchParams(window.location.search).get("token") || new URLSearchParams(window.location.search).get("t");
        if (!tk && window.location.pathname.startsWith("/card/")) {
          tk = decodeURIComponent(window.location.pathname.slice(6));
        }
        if (!tk) throw new Error("No se encontró el token de la tarjeta");

        const res = await fetch("/api/client/request-promotion-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: tk,
            promotionId: currentSelectedPromo.id,
            quantity: currentPromoQty
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Error al solicitar el código");
        
        pdRequestBtn.style.display = "none";
        otpContainer.style.display = "block";
        otpInput.value = "";
        otpInput.focus();
        setPromoResult(resEl, "", "");
        
      } catch (err) {
        let msg = err.message;
        if (msg === "Failed to fetch" || !navigator.onLine) {
          msg = "Sin conexión a internet. Verifica tu red.";
        } else if (msg.includes("NetworkError") || msg.includes("network")) {
          msg = "Problema de red. Verifica tu conexión.";
        }
        setPromoResult(resEl, "err", msg);
        pdRequestBtn.disabled = false;
      }
    });
  }

  const pdOtpInput = document.getElementById("pdOtpInput");
  if (pdOtpInput) {
    pdOtpInput.addEventListener("input", async (e) => {
      const val = e.target.value.trim();
      if (val.length === 6) {
        const resEl = document.getElementById("pdResult");
        const otpContainer = document.getElementById("pdOtpContainer");

        if (!currentSelectedPromo) {
          setPromoResult(resEl, "err", "Promoción no seleccionada");
          return;
        }

        try {
          pdOtpInput.disabled = true;
          setPromoResult(resEl, "info", "Validando compra...");

          let tk = new URLSearchParams(window.location.search).get("token") || new URLSearchParams(window.location.search).get("t");
          if (!tk && window.location.pathname.startsWith("/card/")) {
            tk = decodeURIComponent(window.location.pathname.slice(6));
          }
          if (!tk) throw new Error("No se encontró el token de la tarjeta");

          const res = await fetch("/api/client/request-promotion", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              token: tk,
              promotionId: currentSelectedPromo.id,
              otp: val,
              selectedBranch: document.getElementById("pdBranchSelect")?.value || currentSelectedPromo.branch,
              quantity: currentPromoQty
            })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Código inválido o expirado");

          setPromoResult(resEl, "ok", `¡Compra exitosa! Orden #${data.orderNumber || ''}. Revisa tu correo.`);
          otpContainer.style.display = "none";

          if (currentSelectedPromo && currentSelectedPromo.units !== undefined) {
            currentSelectedPromo.units = Math.max(0, Number(currentSelectedPromo.units) - (currentPromoQty || 1));
            updatePromoTabCounts();
            renderPromotionsByTab(currentPromoClientTab);
          }
          
          if (typeof clientDataCache !== 'undefined' && clientDataCache) {
            clientDataCache.balance = Math.max(0, (clientDataCache.balance || 0) - currentSelectedPromo.points);
          }
          if (typeof syncBalance === "function") syncBalance();

          setTimeout(() => {
            closePromoDetailsModal();
          }, 3000);

        } catch (err) {
          let msg = err.message;
          if (msg === "Failed to fetch" || !navigator.onLine) {
            msg = "Sin conexión a internet. Verifica tu red.";
          } else if (msg.includes("NetworkError") || msg.includes("network")) {
            msg = "Problema de red. Verifica tu conexión.";
          }
          pdOtpInput.disabled = false;
          pdOtpInput.value = "";
          pdOtpInput.focus();
          setPromoResult(resEl, "err", msg);
        }
      }
    });
  }

  if (profilePromocionesBtn && promotionsView && promotionsListClientContainer) {
    profilePromocionesBtn.addEventListener("click", async () => {
      const profileMenu = document.getElementById("profileMenu");
      if (profileMenu && profileMenu.classList.contains("profileMenu--active")) {
        profileMenu.classList.remove("profileMenu--active");
        profileMenu.setAttribute("aria-hidden", "true");
      }

      document.body.style.overflow = "hidden";
      promotionsView.style.display = "flex";
      promotionsView.setAttribute("aria-hidden", "false");
      promotionsListClientContainer.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; color: rgba(255,255,255,0.5); padding: 60px 20px; font-size: 1rem;">Cargando promociones...</div>`;

      try {
        const res = await fetch("/api/admin/promotions", { cache: "no-store" });
        const resData = await res.json();
        if (!res.ok) throw new Error(resData.error);

        allClientPromotions = resData.promotions || [];
        updatePromoTabCounts();
        renderPromotionsByTab("active");

      } catch (err) {
        promotionsListClientContainer.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; color: #ef4444; padding: 40px 20px;">Error al cargar las promociones.</div>`;
      }
    });

    if (promotionsBackBtn) promotionsBackBtn.addEventListener("click", closePromotionsView);
  }


  // Lógica para Comprar Puntos (Wizard)
  const profileBuyPointsBtn = document.getElementById("profileBuyPointsBtn");
  const buyPointsView = document.getElementById("buyPointsView");
  const buyPointsBackBtn = document.getElementById("buyPointsBackBtn");
  
  const step1 = document.getElementById("buyPointsStep1");
  const step2 = document.getElementById("buyPointsStep2");
  const step3 = document.getElementById("buyPointsStep3");
  const stepSuccess = document.getElementById("buyPointsStepSuccess");

  const bcvRateDisplay = document.getElementById("bcvRateDisplay");
  
  const buyPointsInputPts = document.getElementById("buyPointsInputPts");
  const buyPointsInputUsd = document.getElementById("buyPointsInputUsd");
  const buyPointsInputBs = document.getElementById("buyPointsInputBs");
  const buyPointsBtnNext1 = document.getElementById("buyPointsBtnNext1");
  
  const buyPointsDisplayTotalBs = document.getElementById("buyPointsDisplayTotalBs");
  const buyPointsBtnNext2 = document.getElementById("buyPointsBtnNext2");
  
  const buyPointsOriginBank = document.getElementById("buyPointsOriginBank");
  const buyPointsOriginPhoneCode = document.getElementById("buyPointsOriginPhoneCode");
  const buyPointsOriginPhoneNum = document.getElementById("buyPointsOriginPhoneNum");
  const buyPointsOriginId = document.getElementById("buyPointsOriginId");
  const buyPointsRef = document.getElementById("buyPointsRef");
  const buyPointsDate = document.getElementById("buyPointsDate");
  const buyPointsSubmitBtn = document.getElementById("buyPointsSubmitBtn");
  const buyPointsBtnDone = document.getElementById("buyPointsBtnDone");

  let currentBcvRate = null;
  let currentTotalBs = 0;
  let currentTotalPts = 0;
  const PTS_PER_USD = 100;

  function resetBuyPointsWizard() {
    step1.style.display = "flex";
    step2.style.display = "none";
    step3.style.display = "none";
    stepSuccess.style.display = "none";
    
    if (buyPointsInputPts) buyPointsInputPts.value = "";
    if (buyPointsInputUsd) buyPointsInputUsd.value = "";
    if (buyPointsInputBs) buyPointsInputBs.value = "";
    
    if (buyPointsRef) buyPointsRef.value = "";
    
    buyPointsBtnNext1.disabled = true;
    buyPointsSubmitBtn.disabled = true;
    buyPointsSubmitBtn.textContent = "Verificar y Procesar";
  }

  window.showBuyPointsView = function showBuyPointsView() {
    const profileMenu = document.getElementById("profileMenu");
    if (profileMenu) {
      profileMenu.classList.remove("profileMenu--active");
      profileMenu.setAttribute("aria-hidden", "true");
    }
    resetBuyPointsWizard();

        buyPointsView.style.display = "flex";
    buyPointsView.setAttribute("aria-hidden", "false");
    fetchBcvRate();
  }

  function hideBuyPointsView() {
    buyPointsView.style.display = "none";
    buyPointsView.setAttribute("aria-hidden", "true");
  }

  async function fetchBcvRate() {
    try {
      bcvRateDisplay.textContent = "Cargando...";
      const response = await fetch("/api/bcv-rate");
      const data = await response.json();
      if (data && data.rate) {
        currentBcvRate = parseFloat(data.rate);
        bcvRateDisplay.textContent = currentBcvRate.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      } else {
        bcvRateDisplay.textContent = "Error";
      }
    } catch (err) {
      console.error("Error fetching BCV rate:", err);
      bcvRateDisplay.textContent = "Error";
    }
  }
  
  function handleInputPts() {
    if (!currentBcvRate) return;
    const pts = parseFloat(buyPointsInputPts.value);
    if (isNaN(pts) || pts <= 0) {
      buyPointsInputUsd.value = "";
      buyPointsInputBs.value = "";
      validateBuyPointsStep1();
      return;
    }
    const usd = pts / PTS_PER_USD;
    const bs = usd * currentBcvRate;
    
    buyPointsInputUsd.value = usd.toFixed(2);
    buyPointsInputBs.value = bs.toFixed(2);
    
    currentTotalPts = Math.round(pts);
    currentTotalBs = bs;
    validateBuyPointsStep1();
  }

  function handleInputUsd() {
    if (!currentBcvRate) return;
    const usd = parseFloat(buyPointsInputUsd.value);
    if (isNaN(usd) || usd <= 0) {
      buyPointsInputPts.value = "";
      buyPointsInputBs.value = "";
      validateBuyPointsStep1();
      return;
    }
    const pts = Math.round(usd * PTS_PER_USD);
    const bs = usd * currentBcvRate;
    
    buyPointsInputPts.value = pts;
    buyPointsInputBs.value = bs.toFixed(2);
    
    currentTotalPts = pts;
    currentTotalBs = bs;
    validateBuyPointsStep1();
  }

  function handleInputBs() {
    if (!currentBcvRate) return;
    const bs = parseFloat(buyPointsInputBs.value);
    if (isNaN(bs) || bs <= 0) {
      buyPointsInputPts.value = "";
      buyPointsInputUsd.value = "";
      validateBuyPointsStep1();
      return;
    }
    const usd = bs / currentBcvRate;
    const pts = Math.round(usd * PTS_PER_USD);
    
    buyPointsInputUsd.value = usd.toFixed(2);
    buyPointsInputPts.value = pts;
    
    currentTotalPts = pts;
    currentTotalBs = bs;
    validateBuyPointsStep1();
  }

  function validateBuyPointsStep1() {
    const term1 = document.getElementById("bpvTerm1")?.checked;
    const term2 = document.getElementById("bpvTerm2")?.checked;
    const pts = parseFloat(buyPointsInputPts.value);

    if (term1 && term2 && !isNaN(pts) && pts > 0) {
      buyPointsBtnNext1.disabled = false;
    } else {
      buyPointsBtnNext1.disabled = true;
    }
  }

  function validateBuyPointsStep3() {
    const ref = buyPointsRef ? buyPointsRef.value.trim() : "";
    if (ref.length >= 4) {
      buyPointsSubmitBtn.disabled = false;
    } else {
      buyPointsSubmitBtn.disabled = true;
    }
  }

  if (profileBuyPointsBtn && buyPointsView) {
    profileBuyPointsBtn.addEventListener("click", showBuyPointsView);
    buyPointsBackBtn.addEventListener("click", hideBuyPointsView);
    buyPointsBtnDone.addEventListener("click", hideBuyPointsView);

    if (buyPointsInputPts) buyPointsInputPts.addEventListener("input", handleInputPts);
    if (buyPointsInputUsd) buyPointsInputUsd.addEventListener("input", handleInputUsd);
    if (buyPointsInputBs) buyPointsInputBs.addEventListener("input", handleInputBs);
    
    const bpvDot1 = document.getElementById("bpvDot1");
    const bpvDot2 = document.getElementById("bpvDot2");
    const bpvDot3 = document.getElementById("bpvDot3");

    buyPointsBtnNext1.addEventListener("click", () => {
      if (currentTotalPts <= 0) return;
      buyPointsDisplayTotalBs.textContent = currentTotalBs.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      step1.style.display = "none";
      step2.style.display = "flex";
      if (bpvDot2) bpvDot2.classList.add("bpv__step-dot--active");
    });

    buyPointsBtnNext2.addEventListener("click", async () => {
      const originalText = buyPointsBtnNext2.textContent;
      buyPointsBtnNext2.disabled = true;
      buyPointsBtnNext2.textContent = "Buscando transferencia...";

      try {
        let clientToken = "";
        try {
          const url = new URL(window.location.href);
          clientToken = (url.searchParams.get("token") || url.searchParams.get("t") || "").trim();
          if (!clientToken && url.pathname.startsWith("/card/")) {
            clientToken = decodeURIComponent(url.pathname.slice("/card/".length)).trim();
          }
        } catch(e) {}

        const totalBsText = currentTotalBs.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        
        const res = await fetch("/api/buy-points", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cardNumber: clientToken,
            amount: currentTotalPts,
            totalBs: totalBsText,
            autoMatchOnly: true
          })
        });

        const data = await res.json();
        
        if (res.ok && data.success && data.status === 'approved') {
          step2.style.display = "none";
          
          const successTitle = stepSuccess.querySelector(".bpv__success-title");
          const successText = stepSuccess.querySelector(".bpv__success-text");
          if (successTitle && successText) {
            successTitle.textContent = "¡Pago Verificado!";
            successText.textContent = "Tu transferencia fue conciliada automáticamente. Los puntos han sido acreditados.";
          }
          stepSuccess.style.display = "block";
          
          buyPointsBtnNext2.disabled = false;
          buyPointsBtnNext2.textContent = originalText;
          return;
        }
      } catch (e) {
        console.error("AutoMatch error:", e);
      }

      // Si falla, se muestra el formulario del paso 3 sin decir nada, de forma silenciosa
      buyPointsBtnNext2.disabled = false;
      buyPointsBtnNext2.textContent = originalText;
      step2.style.display = "none";
      step3.style.display = "flex";
      if (bpvDot3) bpvDot3.classList.add("bpv__step-dot--active");
    });

    if (buyPointsRef) buyPointsRef.addEventListener("input", validateBuyPointsStep3);

    const term1 = document.getElementById("bpvTerm1");
    const term2 = document.getElementById("bpvTerm2");
    if (term1) term1.addEventListener("change", validateBuyPointsStep1);
    if (term2) term2.addEventListener("change", validateBuyPointsStep1);

    buyPointsSubmitBtn.addEventListener("click", async () => {
      const amount = currentTotalPts;
      const ref = buyPointsRef ? buyPointsRef.value.trim() : "";
      const totalBsText = currentTotalBs.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      
      if (isNaN(amount) || amount <= 0 || ref.length < 4) return;
      
      buyPointsSubmitBtn.disabled = true;
      buyPointsSubmitBtn.textContent = "Verificando pago en el banco...";

      try {
        const nameEl = document.getElementById("clientName");
        const clientName = nameEl ? nameEl.textContent : "Desconocido";
        
        let clientToken = "";
        try {
          const url = new URL(window.location.href);
          clientToken = (url.searchParams.get("token") || url.searchParams.get("t") || "").trim();
          if (!clientToken && url.pathname.startsWith("/card/")) {
            clientToken = decodeURIComponent(url.pathname.slice("/card/".length)).trim();
          }
        } catch(e) {}

        const res = await fetch("/api/buy-points", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cardNumber: clientToken,
            clientName: clientName,
            amount,
            totalBs: totalBsText,
            reference: ref,
            rate: currentBcvRate
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Error al notificar");

        step3.style.display = "none";
        
        // Update success message based on status
        const successTitle = stepSuccess.querySelector(".bpv__success-title");
        const successText = stepSuccess.querySelector(".bpv__success-text");
        
        if (successTitle && successText) {
          if (data.status === 'approved') {
            successTitle.textContent = "¡Pago Verificado!";
            successText.textContent = "Tu transferencia fue conciliada automáticamente. Los puntos han sido acreditados.";
          } else {
            successTitle.textContent = "¡Pago Reportado!";
            successText.textContent = "Estamos esperando confirmación del banco. Te notificaremos pronto.";
          }
        }

        stepSuccess.style.display = "block";
      } catch (err) {
        console.error(err);
        alert(err.message || "Ocurrió un error al notificar el pago. Por favor, intenta de nuevo.");
        buyPointsSubmitBtn.disabled = false;
        buyPointsSubmitBtn.textContent = "Verificar y Procesar";
      }
    });

    // Lógica para botones de copiar (individuales)
    const copyBtns = document.querySelectorAll(".bpv__copy-btn");
    copyBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-copy");
        const el = document.getElementById(targetId);
        if (el) {
          navigator.clipboard.writeText(el.textContent.trim()).then(() => {
            const original = btn.innerHTML;
            btn.textContent = "✓ Copiado";
            btn.style.background = "rgba(16, 185, 129, 0.25)";
            setTimeout(() => {
              btn.innerHTML = original;
              btn.style.background = "";
            }, 2000);
          });
        }
      });
    });

    // Copiar todo
    const copyAllBtn = document.getElementById("copyAllPmBtn");
    if (copyAllBtn) {
      copyAllBtn.addEventListener("click", () => {
        const bank = document.getElementById("pmBank")?.textContent.trim() || "";
        const phone = document.getElementById("pmPhone")?.textContent.trim() || "";
        const id = document.getElementById("pmId")?.textContent.trim() || "";
        const montoStr = currentTotalBs.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const text = `Banco: ${bank}\nTeléfono: ${phone}\nCédula/RIF: ${id}\nMonto: ${montoStr} Bs`;
        navigator.clipboard.writeText(text).then(() => {
          const original = copyAllBtn.innerHTML;
          copyAllBtn.textContent = "✓ ¡Todo copiado!";
          copyAllBtn.style.background = "rgba(16, 185, 129, 0.3)";
          setTimeout(() => {
            copyAllBtn.innerHTML = original;
            copyAllBtn.style.background = "";
          }, 2500);
        });
      });
    }
  }

});
(() => {
  const profileTransferBtn = document.getElementById("profileTransferBtn");
  const modal = document.getElementById("transferModal");
  const closeBtn = document.getElementById("transferCloseBtn");
  const backdrop = document.getElementById("transferModalBackdrop");
  
  if (!profileTransferBtn || !modal) return;

  const steps = {
    1: document.getElementById("transferStep1"),
    2: document.getElementById("transferStep2"),
    3: document.getElementById("transferStep3"),
    4: document.getElementById("transferStep4")
  };

  const state = {
    email: '',
    name: '',
    amount: 0,
    otp: ''
  };

  const getToken = () => {
    let token = '';
    const path = window.location.pathname || "";
    if (path.startsWith("/card/")) {
      token = decodeURIComponent(path.slice("/card/".length)).trim();
    }
    if (!token) {
      const url = new URL(window.location.href);
      token = (url.searchParams.get("token") || url.searchParams.get("t") || "").trim();
    }
    return token;
  };

  const showStep = (stepNumber) => {
    Object.values(steps).forEach(el => {
      if(el) el.style.display = 'none';
    });
    if(steps[stepNumber]) steps[stepNumber].style.display = 'block';
  };

  const openModal = () => {
    // Close profile menu if open
    const menu = document.getElementById("profileMenu");
    if (menu) {
      menu.classList.remove("profileMenu--active");
      menu.setAttribute("aria-hidden", "true");
      const profileTrigger = document.getElementById("profileButton");
      if (profileTrigger) profileTrigger.setAttribute("aria-expanded", "false");
    }

    // Reset state
    state.email = '';
    state.name = '';
    state.amount = 0;
    state.otp = '';
    
    document.getElementById("transferEmailInput").value = '';
    document.getElementById("transferAmountInput").value = '';
    document.getElementById("transferOtpInput").value = '';

    showStep(1);
    
    modal.style.display = 'flex';
    // Small delay to allow display flex to apply before opacity transition
    setTimeout(() => {
      modal.classList.add("transferModal--active");
      modal.setAttribute("aria-hidden", "false");
    }, 10);
  };

  const closeModal = () => {
    modal.classList.remove("transferModal--active");
    modal.setAttribute("aria-hidden", "true");
    setTimeout(() => {
      modal.style.display = 'none';
    }, 300);
  };

  profileTransferBtn.addEventListener("click", openModal);
  closeBtn.addEventListener("click", closeModal);
  backdrop.addEventListener("click", closeModal);
  
  document.getElementById("transferDoneBtn")?.addEventListener("click", closeModal);

  // --- API Calls ---

  const showLoading = (btnId) => {
    const btn = document.getElementById(btnId);
    if(btn) {
      btn.dataset.originalText = btn.textContent;
      btn.textContent = 'Cargando...';
      btn.disabled = true;
    }
  };

  const hideLoading = (btnId) => {
    const btn = document.getElementById(btnId);
    if(btn) {
      btn.textContent = btn.dataset.originalText;
      btn.disabled = false;
    }
  };

  // Step 1: Verify Email
  document.getElementById("transferVerifyEmailBtn")?.addEventListener("click", async () => {
    const emailInput = document.getElementById("transferEmailInput").value.trim();
    if(!emailInput) {
      alert("Por favor ingresa un correo.");
      return;
    }

    showLoading("transferVerifyEmailBtn");
    try {
      const res = await fetch('/api/client/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_email', email: emailInput })
      });
      const data = await res.json();
      
      if(!res.ok) {
        alert(data.error || 'Error al verificar el correo.');
        hideLoading("transferVerifyEmailBtn");
        return;
      }

      state.email = emailInput;
      state.name = data.name;
      
      document.getElementById("transferRecipientName").textContent = state.name;
      document.getElementById("transferAvatarInitials").textContent = state.name ? state.name.substring(0,2).toUpperCase() : '?';
      showStep(2);

    } catch (err) {
      alert('Error de conexión.');
    }
    hideLoading("transferVerifyEmailBtn");
  });

  // Step 2: Request OTP
  document.getElementById("transferRequestBtn")?.addEventListener("click", async () => {
    const amountInput = document.getElementById("transferAmountInput").value;
    const amount = Number(amountInput);

    if(!amount || amount < 1) {
      alert("Por favor ingresa un monto válido (Mínimo 1).");
      return;
    }

    const token = getToken();

    showLoading("transferRequestBtn");
    try {
      const res = await fetch('/api/client/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request_otp', token, email: state.email, amount })
      });
      const data = await res.json();
      
      if(!res.ok) {
        alert(data.error || 'Error al solicitar transferencia.');
        hideLoading("transferRequestBtn");
        return;
      }

      state.amount = amount;
      showStep(3);

    } catch (err) {
      alert('Error de conexión.');
    }
    hideLoading("transferRequestBtn");
  });

  document.getElementById("transferBackTo1Btn")?.addEventListener("click", () => showStep(1));

  // Step 3: Confirm Transfer
  document.getElementById("transferConfirmBtn")?.addEventListener("click", async () => {
    const otpInput = document.getElementById("transferOtpInput").value.trim();
    if(!otpInput || otpInput.length !== 6) {
      alert("Por favor ingresa el código de 6 dígitos.");
      return;
    }

    const token = getToken();

    showLoading("transferConfirmBtn");
    try {
      const res = await fetch('/api/client/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm', token, otp: otpInput })
      });
      const data = await res.json();
      
      if(!res.ok) {
        alert(data.error || 'Código incorrecto o error al confirmar.');
        hideLoading("transferConfirmBtn");
        return;
      }

      if (data.reference) {
        const refEl = document.getElementById("transferReferenceNumber");
        if (refEl) refEl.textContent = data.reference;
      }
      
      showStep(4);
      
      // Update global balance and refresh UI if possible
      setTimeout(() => {
        if(window.loadClientData && token) {
           window.loadClientData(token);
        }
      }, 1500);

    } catch (err) {
      alert('Error de conexión.');
    }
    hideLoading("transferConfirmBtn");
  });

  document.getElementById("transferBackTo2Btn")?.addEventListener("click", () => showStep(2));
})();


  (() => {
    const btn = document.getElementById("profileUpdatePhoneBtn");
    const modal = document.getElementById("phoneModal");
    const saveBtn = document.getElementById("phoneModalSaveBtn");
    const cancelBtn = document.getElementById("phoneModalCancelBtn");
    const input = document.getElementById("phoneModalInput");
    if (!btn || !modal) return;
    btn.addEventListener("click", () => {
      const menu = document.getElementById("profileMenu");
      if (menu) { menu.classList.remove("profileMenu--active"); menu.setAttribute("aria-hidden", "true"); }
      if (cancelBtn) cancelBtn.style.display = "block";
      modal.classList.add("firstOpenModal--active");
      modal.setAttribute("aria-hidden", "false");
    });
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        modal.classList.remove("firstOpenModal--active");
        modal.setAttribute("aria-hidden", "true");
        if (cancelBtn) cancelBtn.style.display = "none";
      });
    }
    if (saveBtn && input) {
      saveBtn.onclick = async () => {
        const tel = input.value.trim();
        if (tel.length < 10) return alert("Ingresa un número válido.");
        if (!confirm("Confirma tu número: " + tel)) return;
        saveBtn.disabled = true; saveBtn.textContent = "Guardando...";
        try {
          let token = ""; try { const u = new URL(window.location.href); token = (u.searchParams.get("token") || u.searchParams.get("t") || "").trim(); if (!token && u.pathname.startsWith("/card/")) token = decodeURIComponent(u.pathname.slice(6)).trim(); } catch(e){}
          const res = await fetch("/api/client/update-phone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token, telefono: tel }) });
          if (!res.ok) throw new Error("Error");
          modal.classList.remove("firstOpenModal--active");
          modal.setAttribute("aria-hidden", "true");
          if (cancelBtn) cancelBtn.style.display = "none";
          saveBtn.disabled = false; saveBtn.textContent = "Guardar Teléfono";
          alert("Teléfono actualizado.");
          if (typeof runFirstOpenFlow === "function") setTimeout(() => runFirstOpenFlow(), 300);
        } catch (err) {
          alert("Error al guardar.");
          saveBtn.disabled = false; saveBtn.textContent = "Guardar Teléfono";
        }
      };
    }
  })();
