const DRAFT_KEY = "robofamily_draft_data_v1";
const ANIMATION_MS = 450;

const urlParams = new URLSearchParams(window.location.search);
const canEdit = urlParams.get("edit") === "1" || urlParams.get("edit") === "true";

function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadAppData() {
  if (canEdit) {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) return JSON.parse(saved);
    } catch (err) {
      console.warn("Failed to load draft, falling back to data.js", err);
    }
  }
  return cloneData(ROBO_DATA);
}

let appData = loadAppData();
let isEditMode = false;
let activeCardEl = null;
let activeItemData = null;
let isAnimating = false;
let toastTimer = null;
let currentFilter = "all";
let searchQuery = "";

const stationsSection = document.getElementById("stations-section");
const jigsSection = document.getElementById("jigs-section");
const stationsGrid = document.getElementById("stations-grid");
const jigsGrid = document.getElementById("jigs-grid");
const stationsCountEl = document.getElementById("stations-count");
const jigsCountEl = document.getElementById("jigs-count");
const heroStationsCountEl = document.getElementById("hero-stations-count");
const heroJigsCountEl = document.getElementById("hero-jigs-count");
const emptyStateEl = document.getElementById("empty-state");
const emptyResetBtn = document.getElementById("empty-reset-btn");

const filterTabs = document.querySelectorAll(".filter-tab");
const searchInput = document.getElementById("search-input");
const clearSearchBtn = document.getElementById("clear-search-btn");

const backdrop = document.getElementById("backdrop");
const expandedCard = document.getElementById("expanded-card");
const closeBtn = document.getElementById("modal-close");

const modalVisual = document.getElementById("modal-visual");
const modalMediaBar = document.getElementById("modal-media-bar");
const modalCaption = document.getElementById("modal-caption");
const modalThumbs = document.getElementById("modal-thumbs");

const viewContent = document.getElementById("view-content");
const modalTag = document.getElementById("modal-tag");
const modalTitle = document.getElementById("modal-title");
const modalSummary = document.getElementById("modal-summary");
const modalDescription = document.getElementById("modal-description");
const modalSpecs = document.getElementById("modal-specs");

const editorToolbar = document.getElementById("editor-toolbar");
const toggleEditBtn = document.getElementById("toggle-edit-btn");
const exportDataBtn = document.getElementById("export-data-btn");
const resetDraftBtn = document.getElementById("reset-draft-btn");
const toastEl = document.getElementById("toast");

const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCaption = document.getElementById("lightbox-caption");
const lightboxClose = document.getElementById("lightbox-close");

const editForm = document.getElementById("edit-form");
const editTag = document.getElementById("edit-tag");
const editTitle = document.getElementById("edit-title");
const editSummary = document.getElementById("edit-summary");
const editCover = document.getElementById("edit-cover");
const editDescription = document.getElementById("edit-description");
const editSpecs = document.getElementById("edit-specs");
const editGalleryList = document.getElementById("edit-gallery-list");
const addMediaBtn = document.getElementById("add-media-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2800);
}

function syncToolbarUI() {
  if (!canEdit) {
    editorToolbar.classList.add("is-hidden");
    document.body.classList.remove("edit-mode");
    return;
  }

  editorToolbar.classList.remove("is-hidden");
  const hasDraft = Boolean(localStorage.getItem(DRAFT_KEY));
  toggleEditBtn.classList.toggle("is-active", isEditMode);
  toggleEditBtn.textContent = isEditMode ? "✓ Done Editing" : "✎ Edit Mode";
  document.body.classList.toggle("edit-mode", isEditMode);

  exportDataBtn.classList.toggle("is-hidden", !isEditMode && !hasDraft);
  resetDraftBtn.classList.toggle("is-hidden", !hasDraft);
}

function itemMatchesQuery(item, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  const haystack = [
    item.tag,
    item.title,
    item.summary,
    item.description,
    ...(item.specs || [])
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

function hasVideoMedia(item) {
  return Array.isArray(item.gallery) && item.gallery.some((m) => m.type === "video");
}

function populateCardElement(cardEl, item) {
  cardEl.innerHTML = "";

  const visual = document.createElement("div");
  visual.className = "card-visual";
  visual.style.background = item.gradient || "linear-gradient(135deg, #334155, #0f172a)";

  if (item.cover) {
    visual.classList.add("has-cover");
    const img = document.createElement("img");
    img.className = "cover-img";
    img.src = item.cover;
    img.alt = item.title;
    img.loading = "lazy";
    img.onerror = () => {
      visual.classList.remove("has-cover");
      const fallback = document.createElement("span");
      fallback.textContent = item.title;
      img.replaceWith(fallback);
    };
    visual.appendChild(img);
  } else {
    const span = document.createElement("span");
    span.textContent = item.title;
    visual.appendChild(span);
  }

  if (hasVideoMedia(item)) {
    const badge = document.createElement("span");
    badge.className = "media-badge";
    badge.textContent = "▶ Video";
    visual.appendChild(badge);
  }

  const body = document.createElement("div");
  body.className = "card-body";

  const tag = document.createElement("span");
  tag.className = "card-tag";
  tag.textContent = item.tag;

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = item.title;

  const summary = document.createElement("p");
  summary.className = "card-summary";
  summary.textContent = item.summary;

  body.append(tag, title, summary);
  cardEl.append(visual, body);
}

function renderAllGrids() {
  stationsGrid.innerHTML = "";
  jigsGrid.innerHTML = "";

  heroStationsCountEl.textContent = appData.stations.length;
  heroJigsCountEl.textContent = appData.jigs.length;

  const filteredStations =
    currentFilter === "jigs"
      ? []
      : appData.stations.filter((item) => itemMatchesQuery(item, searchQuery));

  const filteredJigs =
    currentFilter === "stations"
      ? []
      : appData.jigs.filter((item) => itemMatchesQuery(item, searchQuery));

  filteredStations.forEach((item) => {
    const card = document.createElement("div");
    card.className = "card";
    populateCardElement(card, item);
    card.addEventListener("click", () => openCard(card, item));
    stationsGrid.appendChild(card);
  });

  filteredJigs.forEach((item) => {
    const card = document.createElement("div");
    card.className = "card";
    populateCardElement(card, item);
    card.addEventListener("click", () => openCard(card, item));
    jigsGrid.appendChild(card);
  });

  const sLen = filteredStations.length;
  const jLen = filteredJigs.length;
  stationsCountEl.textContent = `${sLen} ${sLen === 1 ? "Station" : "Stations"}`;
  jigsCountEl.textContent = `${jLen} ${jLen === 1 ? "Type" : "Types"}`;

  stationsSection.classList.toggle("is-hidden", currentFilter === "jigs" || sLen === 0);
  jigsSection.classList.toggle("is-hidden", currentFilter === "stations" || jLen === 0);
  emptyStateEl.classList.toggle("is-hidden", sLen + jLen > 0);
}

function openLightbox(src, caption) {
  lightboxImg.src = src;
  lightboxImg.alt = caption || "Zoomed preview";
  lightboxCaption.textContent = caption || "";
  lightbox.classList.add("is-open");
  lightbox.setAttribute("aria-hidden", "false");
}

function closeLightbox() {
  lightbox.classList.remove("is-open");
  lightbox.setAttribute("aria-hidden", "true");
  lightboxImg.src = "";
}

function stopActiveVideo() {
  const activeVideo = modalVisual.querySelector("video");
  if (activeVideo) {
    activeVideo.pause();
    activeVideo.removeAttribute("src");
    activeVideo.load();
  }
}

function showMediaItem(mediaItem, fallbackGradient, fallbackTitle) {
  stopActiveVideo();
  modalVisual.innerHTML = "";

  if (!mediaItem) {
    modalVisual.style.background = fallbackGradient;
    const span = document.createElement("span");
    span.textContent = fallbackTitle;
    modalVisual.appendChild(span);
    modalCaption.textContent = "";
    return;
  }

  if (mediaItem.type === "video") {
    modalVisual.style.background = "#0f172a";
    const video = document.createElement("video");
    video.className = "stage-media";
    video.src = mediaItem.src;
    if (mediaItem.poster) video.poster = mediaItem.poster;
    video.controls = true;
    video.playsInline = true;
    modalVisual.appendChild(video);
  } else {
    modalVisual.style.background = "#ffffff";
    const img = document.createElement("img");
    img.className = "stage-media";
    img.src = mediaItem.src;
    img.alt = mediaItem.caption || fallbackTitle;
    img.addEventListener("click", () => openLightbox(mediaItem.src, mediaItem.caption || fallbackTitle));
    modalVisual.appendChild(img);

    const zoomHint = document.createElement("span");
    zoomHint.className = "zoom-hint";
    zoomHint.textContent = "Click image to zoom";
    modalVisual.appendChild(zoomHint);
  }

  modalCaption.textContent = mediaItem.caption || "";
}

function setupMediaGallery(data) {
  modalThumbs.innerHTML = "";
  const gallery = Array.isArray(data.gallery) ? data.gallery : [];

  if (gallery.length === 0) {
    modalMediaBar.classList.add("is-hidden");
    if (data.cover) {
      showMediaItem({ type: "image", src: data.cover, caption: "" }, data.gradient, data.title);
    } else {
      showMediaItem(null, data.gradient, data.title);
    }
    return;
  }

  showMediaItem(gallery[0], data.gradient, data.title);

  if (gallery.length > 1 || gallery[0].caption) {
    modalMediaBar.classList.remove("is-hidden");
  } else {
    modalMediaBar.classList.add("is-hidden");
  }

  if (gallery.length > 1) {
    gallery.forEach((media, index) => {
      const btn = document.createElement("button");
      btn.className = `thumb-btn ${index === 0 ? "is-active" : ""}`;
      btn.type = "button";

      if (media.type === "video") {
        btn.innerHTML = media.poster
          ? `<img src="${media.poster}" alt="Video thumbnail" /><span class="thumb-video-badge">&#9654;</span>`
          : `<span>&#9654; Video</span>`;
      } else {
        const thumbImg = document.createElement("img");
        thumbImg.src = media.src;
        thumbImg.alt = "Image thumbnail";
        btn.appendChild(thumbImg);
      }

      btn.addEventListener("click", () => {
        modalThumbs.querySelectorAll(".thumb-btn").forEach((el) => el.classList.remove("is-active"));
        btn.classList.add("is-active");
        showMediaItem(media, data.gradient, data.title);
      });

      modalThumbs.appendChild(btn);
    });
  }
}

function renderModalView(data) {
  modalTag.textContent = data.tag;
  modalTitle.textContent = data.title;
  modalSummary.textContent = data.summary;
  modalDescription.textContent = data.description;

  modalSpecs.innerHTML = "";
  (data.specs || []).forEach((spec) => {
    const li = document.createElement("li");
    li.textContent = spec;
    modalSpecs.appendChild(li);
  });

  setupMediaGallery(data);
}

function createGalleryEditorRow(media = { type: "image", src: "", poster: "", caption: "" }) {
  const row = document.createElement("div");
  row.className = "gallery-row";

  const typeSelect = document.createElement("select");
  typeSelect.className = "g-type";
  typeSelect.innerHTML = `
    <option value="image">Image</option>
    <option value="video">Video</option>
  `;
  typeSelect.value = media.type === "video" ? "video" : "image";

  const inputsWrap = document.createElement("div");
  inputsWrap.className = "gallery-row-inputs";

  const srcInput = document.createElement("input");
  srcInput.className = "g-src";
  srcInput.type = "text";
  srcInput.placeholder = "File path (e.g., assets/stations/demo.mp4)";
  srcInput.value = media.src || "";

  const captionInput = document.createElement("input");
  captionInput.className = "g-caption";
  captionInput.type = "text";
  captionInput.placeholder = "Caption (optional)";
  captionInput.value = media.caption || "";

  const posterInput = document.createElement("input");
  posterInput.className = "g-poster";
  posterInput.type = "text";
  posterInput.placeholder = "Video poster path (optional)";
  posterInput.value = media.poster || "";
  posterInput.classList.toggle("is-hidden", typeSelect.value !== "video");

  typeSelect.addEventListener("change", () => {
    posterInput.classList.toggle("is-hidden", typeSelect.value !== "video");
  });

  inputsWrap.append(srcInput, captionInput, posterInput);

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "remove-media-btn";
  removeBtn.title = "Remove item";
  removeBtn.innerHTML = "&times;";
  removeBtn.addEventListener("click", () => row.remove());

  row.append(typeSelect, inputsWrap, removeBtn);
  return row;
}

function fillEditForm(data) {
  editTag.value = data.tag || "";
  editTitle.value = data.title || "";
  editSummary.value = data.summary || "";
  editCover.value = data.cover || "";
  editDescription.value = data.description || "";
  editSpecs.value = (data.specs || []).join("\n");

  editGalleryList.innerHTML = "";
  (data.gallery || []).forEach((media) => {
    editGalleryList.appendChild(createGalleryEditorRow(media));
  });
}

function openCard(cardEl, data) {
  if (isAnimating || activeCardEl) return;
  isAnimating = true;
  activeCardEl = cardEl;
  activeItemData = data;

  const rect = cardEl.getBoundingClientRect();

  renderModalView(data);

  if (isEditMode && canEdit) {
    fillEditForm(data);
    viewContent.classList.add("is-hidden");
    editForm.classList.remove("is-hidden");
  } else {
    viewContent.classList.remove("is-hidden");
    editForm.classList.add("is-hidden");
  }

  expandedCard.style.transition = "none";
  expandedCard.style.display = "block";
  expandedCard.style.top = `${rect.top}px`;
  expandedCard.style.left = `${rect.left}px`;
  expandedCard.style.width = `${rect.width}px`;
  expandedCard.style.height = `${rect.height}px`;
  expandedCard.setAttribute("aria-hidden", "false");

  cardEl.style.opacity = "0";
  document.body.style.overflow = "hidden";

  expandedCard.offsetHeight;

  const targetWidth = Math.min(window.innerWidth * 0.92, 840);
  const targetHeight = Math.min(window.innerHeight * 0.88, 780);
  const targetTop = (window.innerHeight - targetHeight) / 2;
  const targetLeft = (window.innerWidth - targetWidth) / 2;

  expandedCard.style.transition = `all ${ANIMATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
  expandedCard.style.top = `${targetTop}px`;
  expandedCard.style.left = `${targetLeft}px`;
  expandedCard.style.width = `${targetWidth}px`;
  expandedCard.style.height = `${targetHeight}px`;

  expandedCard.classList.add("is-open");
  backdrop.classList.add("is-visible");

  setTimeout(() => {
    isAnimating = false;
  }, ANIMATION_MS);
}

function closeCard() {
  if (isAnimating || !activeCardEl) return;
  isAnimating = true;

  stopActiveVideo();
  expandedCard.scrollTop = 0;

  const rect = activeCardEl.getBoundingClientRect();
  expandedCard.classList.remove("is-open");
  backdrop.classList.remove("is-visible");

  expandedCard.style.transition = `all ${ANIMATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
  expandedCard.style.top = `${rect.top}px`;
  expandedCard.style.left = `${rect.left}px`;
  expandedCard.style.width = `${rect.width}px`;
  expandedCard.style.height = `${rect.height}px`;

  setTimeout(() => {
    expandedCard.style.display = "none";
    expandedCard.setAttribute("aria-hidden", "true");
    activeCardEl.style.opacity = "1";
    document.body.style.overflow = "";
    activeCardEl = null;
    activeItemData = null;
    isAnimating = false;
  }, ANIMATION_MS);
}

filterTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    filterTabs.forEach((t) => {
      t.classList.remove("is-active");
      t.setAttribute("aria-selected", "false");
    });
    tab.classList.add("is-active");
    tab.setAttribute("aria-selected", "true");
    currentFilter = tab.dataset.filter || "all";
    renderAllGrids();
  });
});

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value.trim();
  clearSearchBtn.classList.toggle("is-hidden", !searchQuery);
  renderAllGrids();
});

function resetFilters() {
  searchQuery = "";
  searchInput.value = "";
  clearSearchBtn.classList.add("is-hidden");
  currentFilter = "all";
  filterTabs.forEach((t) => {
    const isAll = t.dataset.filter === "all";
    t.classList.toggle("is-active", isAll);
    t.setAttribute("aria-selected", String(isAll));
  });
  renderAllGrids();
}

clearSearchBtn.addEventListener("click", () => {
  searchQuery = "";
  searchInput.value = "";
  clearSearchBtn.classList.add("is-hidden");
  renderAllGrids();
  searchInput.focus();
});

emptyResetBtn.addEventListener("click", resetFilters);

addMediaBtn.addEventListener("click", () => {
  editGalleryList.appendChild(createGalleryEditorRow());
});

editForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!activeItemData || !activeCardEl) return;

  activeItemData.tag = editTag.value.trim();
  activeItemData.title = editTitle.value.trim();
  activeItemData.summary = editSummary.value.trim();
  activeItemData.cover = editCover.value.trim();
  activeItemData.description = editDescription.value.trim();
  activeItemData.specs = editSpecs.value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const galleryRows = editGalleryList.querySelectorAll(".gallery-row");
  const updatedGallery = [];
  galleryRows.forEach((row) => {
    const src = row.querySelector(".g-src").value.trim();
    if (!src) return;

    const type = row.querySelector(".g-type").value;
    const caption = row.querySelector(".g-caption").value.trim();
    const poster = row.querySelector(".g-poster").value.trim();

    const mediaObj = { type, src };
    if (type === "video" && poster) mediaObj.poster = poster;
    if (caption) mediaObj.caption = caption;
    updatedGallery.push(mediaObj);
  });
  activeItemData.gallery = updatedGallery;

  localStorage.setItem(DRAFT_KEY, JSON.stringify(appData));

  populateCardElement(activeCardEl, activeItemData);
  renderModalView(activeItemData);
  syncToolbarUI();

  showToast("Changes applied! Click 'Export data.js' when finished.");
  closeCard();
});

cancelEditBtn.addEventListener("click", closeCard);

toggleEditBtn.addEventListener("click", () => {
  isEditMode = !isEditMode;
  syncToolbarUI();
  showToast(isEditMode ? "Edit Mode enabled. Click any card to edit." : "Switched back to View Mode.");
});

exportDataBtn.addEventListener("click", () => {
  const fileContent = `const ROBO_DATA = ${JSON.stringify(appData, null, 2)};\n`;
  const blob = new Blob([fileContent], { type: "application/javascript;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "data.js";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  showToast("Exported data.js. Replace the original file in your folder.");
});

resetDraftBtn.addEventListener("click", () => {
  if (!confirm("Discard unsaved draft changes and restore from data.js?")) return;
  localStorage.removeItem(DRAFT_KEY);
  appData = cloneData(ROBO_DATA);
  renderAllGrids();
  syncToolbarUI();
  showToast("Restored original data.js content.");
});

lightboxClose.addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});

closeBtn.addEventListener("click", closeCard);
backdrop.addEventListener("click", closeCard);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (lightbox.classList.contains("is-open")) {
    closeLightbox();
    return;
  }
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  closeCard();
});

renderAllGrids();
syncToolbarUI();
