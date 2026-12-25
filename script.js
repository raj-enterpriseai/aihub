const filters = [...document.querySelectorAll(".filter")];
const cards = [...document.querySelectorAll(".use-case-card")];
const searchInput = document.querySelector("#search-input");
const emptyState = document.querySelector("#empty-state");

let activeFilter = "all";

function filterCards() {
  const query = searchInput.value.trim().toLowerCase();
  let visibleCount = 0;

  cards.forEach((card) => {
    const matchesCategory = activeFilter === "all" || card.dataset.category === activeFilter;
    const matchesSearch = !query || card.dataset.search.includes(query) || card.textContent.toLowerCase().includes(query);
    const visible = matchesCategory && matchesSearch;
    card.hidden = !visible;
    if (visible) visibleCount += 1;
  });

  emptyState.hidden = visibleCount !== 0;
}

filters.forEach((filter) => {
  filter.addEventListener("click", () => {
    filters.forEach((item) => item.classList.remove("active"));
    filter.classList.add("active");
    activeFilter = filter.dataset.filter;
    filterCards();
  });
});

searchInput.addEventListener("input", filterCards);

const dialog = document.querySelector("#use-case-dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogCategory = document.querySelector("#dialog-category");
const dialogDescription = document.querySelector("#dialog-description");
const dialogClose = dialog.querySelector(".dialog-close");
const sowUpload = document.querySelector("#sow-upload");
const sowFile = document.querySelector("#sow-file");
const sowStatus = document.querySelector("#sow-status");
const sowOutline = document.querySelector("#sow-outline");
const sowOutlineContent = document.querySelector("#sow-outline-content");

function cleanOutlineText(text) {
  return text
    .replace(/\s+/g, " ")
    .replace(/^\s*[•\-–]\s*/, "")
    .trim();
}

function uniqueLines(lines) {
  return [...new Set(lines.map(cleanOutlineText).filter((line) => line.length > 8))];
}

function createOutlineSection(title, lines) {
  const section = document.createElement("section");
  const heading = document.createElement("h4");
  const list = document.createElement("ul");

  heading.textContent = title;
  section.append(heading);

  uniqueLines(lines).slice(0, 8).forEach((line) => {
    const item = document.createElement("li");
    item.textContent = line;
    list.append(item);
  });

  section.append(list);
  return section;
}

function buildSowOutline(text) {
  const normalized = text.replace(/\r/g, "");
  const lines = normalized.split("\n").map((line) => line.trim()).filter(Boolean);
  const milestones = lines.filter((line) =>
    /\b(milestone|phase|deliverable|deadline|due date|timeline|schedule)\b/i.test(line)
  );
  const keyTerms = lines.filter((line) =>
    /\b(term|payment|fee|billing|price|scope|governance|termination|liability|warranty|confidential|compliance|approval|acceptance|ownership|renewal)\b/i.test(line)
  );
  const obligations = lines.filter((line) =>
    /\b(must|shall|will|responsible|obligation|requirement|client|vendor|supplier|contractor)\b/i.test(line)
  );

  sowOutlineContent.replaceChildren();
  sowOutlineContent.append(
    createOutlineSection("Milestones and deliverables", milestones.length ? milestones : ["No explicit milestone or delivery language detected"]),
    createOutlineSection("Key terms", keyTerms.length ? keyTerms : ["No high-confidence commercial terms detected"]),
    createOutlineSection("Responsibilities and obligations", obligations.length ? obligations : ["No explicit obligation language detected"])
  );
  sowOutline.hidden = false;
}

cards.forEach((card) => {
  const footer = card.querySelector(".card-footer");
  const code = footer?.lastElementChild;
  const title = card.querySelector("h3")?.textContent.trim();
  const category = card.querySelector(".tag")?.textContent.trim();
  const description = card.querySelector("p")?.textContent.trim();
  const industry = card.dataset.industry;
  const company = card.dataset.company;

  const metadata = document.createElement("div");
  metadata.className = "industry-company";
  metadata.innerHTML =
    `<span><strong>Industry</strong>${industry}</span>` +
    `<span><strong>Company</strong>${company}</span>`;
  footer?.before(metadata);

  if (code) code.classList.add("card-code");

  if (footer && title) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "use-case-button";
    button.textContent = "View use case";
    button.setAttribute("aria-label", `View ${title}`);
    button.addEventListener("click", () => {
      dialogTitle.textContent = title;
      dialogCategory.textContent = category;
      dialogDescription.textContent = description;
      sowUpload.hidden = title !== "AI SOW Review";
      if (title !== "AI SOW Review") {
        sowOutline.hidden = true;
        sowStatus.textContent = "";
        sowFile.value = "";
      }
      dialog.showModal();
    });
    footer.append(button);
  }
});

dialogClose.addEventListener("click", () => dialog.close());

dialog.querySelector(".dialog-action").addEventListener("click", () => dialog.close());

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

sowFile.addEventListener("change", async () => {
  const file = sowFile.files?.[0];
  if (!file) return;

  sowStatus.textContent = "Reading PDF...";
  sowOutline.hidden = true;

  try {
    const pdfjs = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";

    const data = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data }).promise;
    const pageTexts = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pageTexts.push(content.items.map((item) => item.str).join(" "));
    }

    buildSowOutline(pageTexts.join("\n"));
    sowStatus.textContent = `Analyzed ${pdf.numPages} page${pdf.numPages === 1 ? "" : "s"} from ${file.name}`;
  } catch (error) {
    sowStatus.textContent = "Could not read this PDF. Check that it is text-based and try again.";
    console.error(error);
  }
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }
});
