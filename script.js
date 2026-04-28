async function loadBibFile() {
  const container = document.getElementById("publication-list");

  try {
    const response = await fetch("publications.bib");

    if (!response.ok) {
      throw new Error("Could not load publications.bib");
    }

    const bibText = await response.text();

    const publications = parseBibTeX(bibText).sort(sortPublications);

    container.innerHTML = renderPublicationsByYear(publications);
  } catch (error) {
    container.innerHTML = `
      <p><strong>Error loading publications.</strong></p>
      <p>${error.message}</p>
      <pre>python -m http.server 8000</pre>
    `;
    console.error(error);
  }
}

function parseBibTeX(text) {
  const entries = text.match(/@[a-zA-Z]+\s*{[\s\S]*?(?=\n@|$)/g) || [];

  return entries.map(entry => {
    const typeMatch = entry.match(/@([a-zA-Z]+)\s*{/);
    const type = typeMatch ? typeMatch[1].toLowerCase() : "";

    const fields = {};
    const fieldRegex = /(\w+)\s*=\s*[{"]([\s\S]*?)[}"],?\s*(?=\n\s*\w+\s*=|\n\s*})/g;

    let match;
    while ((match = fieldRegex.exec(entry)) !== null) {
      fields[match[1].toLowerCase()] = cleanBibText(match[2]);
    }

    fields.type = type;
    return fields;
  });
}

function cleanBibText(text) {
  return text
    .replace(/\{\\'a\}/g, "á")
    .replace(/\{\\'e\}/g, "é")
    .replace(/\{\\'i\}/g, "í")
    .replace(/\{\\'o\}/g, "ó")
    .replace(/\{\\'u\}/g, "ú")
    .replace(/\{\\~n\}/g, "ñ")
    .replace(/\n/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function sortPublications(a, b) {
  const yearDiff = Number(b.year || 0) - Number(a.year || 0);
  if (yearDiff !== 0) return yearDiff;

  const order = {
    article: 1,
    inproceedings: 2,
    conference: 2,
    incollection: 3,
    inbook: 3,
    book: 3,
    booksandchapters: 3
  };

  return (order[a.type] || 99) - (order[b.type] || 99);
}

function renderPublicationsByYear(publications) {
  const grouped = {};

  publications.forEach(pub => {
    const year = pub.year || "No year";
    if (!grouped[year]) grouped[year] = [];
    grouped[year].push(pub);
  });

  return Object.keys(grouped)
    .sort((a, b) => Number(b) - Number(a))
    .map(year => `
      <div class="publication-year-group">
        <h3>${year}</h3>
        ${grouped[year].map(renderPublication).join("")}
      </div>
    `)
    .join("");
}

function renderPublication(pub) {
  const authors = formatAuthors(pub.author || "");
  const title = pub.title || "Untitled";
  const year = pub.year || "";
  const venue = pub.journal || pub.booktitle || "";
  const typeLabel = getPublicationTypeLabel(pub);
  const status = getStatus(pub);
  const highlightClass = pub.highlight === "true" ? "highlight" : "";

  const titleHTML = pub.url
    ? `<a href="${pub.url}" target="_blank" rel="noopener noreferrer">${title}</a>`
    : title;

  const githubHTML = pub.github
    ? githubIconLink(pub.github)
    : "";

  return `
    <article class="publication ${highlightClass}">
      <div class="publication-badges">
        <span class="pub-type">${typeLabel}</span>
        ${status}
      </div>

      <div class="publication-title">
        ${titleHTML}
        ${githubHTML}
      </div>

      <div class="publication-meta">${authors}${year ? ` (${year})` : ""}</div>
      ${venue ? `<div class="publication-venue">${venue}</div>` : ""}
    </article>
  `;
}

function githubIconLink(url) {
  return `
    <a href="${url}" target="_blank" rel="noopener noreferrer" class="github-link" title="GitHub">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path fill="currentColor" d="M12 .5C5.65.5.5 5.65.5 12c0 5.1 3.29 9.43 7.86 10.96.57.1.78-.25.78-.55
        0-.27-.01-1.15-.02-2.08-3.2.7-3.88-1.54-3.88-1.54-.52-1.34-1.28-1.7-1.28-1.7-1.05-.72.08-.7.08-.7
        1.16.08 1.77 1.2 1.77 1.2 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.7
        0-1.26.45-2.3 1.2-3.1-.12-.3-.52-1.5.12-3.13 0 0 .98-.31 3.2 1.18.93-.26 1.92-.39 2.9-.39.99 0
        1.98.13 2.9.39 2.22-1.5 3.2-1.18 3.2-1.18.64 1.63.24 2.83.12 3.13.75.8 1.2 1.84 1.2 3.1
        0 4.43-2.7 5.4-5.27 5.68.41.36.77 1.08.77 2.18 0 1.58-.01 2.85-.01 3.24 0 .3.2.66.79.55A11.5
        11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/>
      </svg>
    </a>
  `;
}

function formatAuthors(authorString) {
  return authorString
    .split(" and ")
    .map(author => {
      const cleanAuthor = cleanBibText(author);
      const parts = cleanAuthor.split(",");

      const formatted =
        parts.length === 2
          ? `${parts[1].trim()} ${parts[0].trim()}`
          : cleanAuthor.trim();

      return highlightMyName(formatted);
    })
    .join(", ");
}

function highlightMyName(name) {
  const normalized = normalizeText(name);

  if (
    normalized.includes("ivan pereira-sanchez") ||
    normalized.includes("ivan pereira sanchez")
  ) {
    return `<strong>${name}</strong>`;
  }

  return name;
}

function normalizeText(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function hasKeyword(pub, keyword) {
  const rawKeywords = pub.keyword || pub.keywords || "";

  return rawKeywords
    .split(",")
    .map(k => k.trim().toLowerCase())
    .includes(keyword.toLowerCase());
}

function getStatus(pub) {
  if (hasKeyword(pub, "underreview")) {
    return `<span class="status review">Under Review</span>`;
  }

  if (hasKeyword(pub, "accepted")) {
    return `<span class="status accepted">Accepted</span>`;
  }

  return "";
}

function getPublicationTypeLabel(pub) {
  const type = (pub.type || "").toLowerCase();

  if (type === "article") return "Journal";
  if (type === "inproceedings" || type === "conference") return "Conference";

  if (["incollection", "inbook", "book", "booksandchapters"].includes(type)) {
    return "Chapter";
  }

  return "Other";
}

loadBibFile();