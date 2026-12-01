import jsPDF from 'jspdf';

export interface ResumeData {
  header: {
    fullName: string;
    rollNo: string;
    email: string;
    phone: string;
    location: string;
    branch: string;
    headline: string;
    links: {
      github?: string;
      linkedin?: string;
      portfolio?: string;
    };
  };
  professionalSummary: string;
  education: Array<{
    institution: string;
    degree: string;
    period: string;
    scoreLabel: string;
    highlights: string[];
  }>;
  technicalSkills: {
    languages: string[];
    frameworksAndLibraries: string[];
    databasesAndCloud: string[];
    toolsAndCore: string[];
  };
  experience: Array<{
    role: string;
    organization: string;
    period: string;
    type: string;
    bullets: string[];
  }>;
  projects: Array<{
    title: string;
    techStack: string[];
    role?: string;
    githubUrl?: string;
    liveUrl?: string;
    bullets: string[];
  }>;
  certifications: Array<{
    title: string;
    issuingOrg: string;
    issueDate?: string;
    credentialId?: string;
    credentialUrl?: string;
  }>;
  achievementsAndActivity: string[];
  atsAnalysis?: {
    score: number;
    strengths: string[];
    improvements: string[];
    keywordsMatched: string[];
  };
  generatedBy?: string;
  targetRole?: string;
  generatedAt?: string;
}

export type ResumeTemplateStyle = 'CLASSIC_ATS' | 'MODERN_ACCENT';

/**
 * Generates and downloads a crisp, selectable-text A4 ATS Resume PDF directly
 * using jsPDF (not browser page printing).
 */
export function downloadResumePdf(resume: ResumeData, template: ResumeTemplateStyle = 'CLASSIC_ATS') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  let y = 14;

  const isModern = template === 'MODERN_ACCENT';
  const primaryRgb: [number, number, number] = isModern ? [30, 64, 175] : [17, 24, 39];
  const mutedRgb: [number, number, number] = [75, 85, 99];
  const bodyRgb: [number, number, number] = [31, 41, 55];
  const lineRgb: [number, number, number] = isModern ? [147, 197, 253] : [156, 163, 175];
  const fontBase = isModern ? 'helvetica' : 'times';

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 13) {
      doc.addPage();
      y = 14;
    }
  };

  const drawSectionHeader = (title: string) => {
    ensureSpace(11);
    y += 2.5;
    doc.setFont(fontBase, 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...primaryRgb);
    doc.text(title.toUpperCase(), marginX, y);
    y += 1.6;
    doc.setDrawColor(...lineRgb);
    doc.setLineWidth(isModern ? 0.5 : 0.35);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4;
  };

  const drawWrappedText = (text: string, opts?: { size?: number; bold?: boolean; italic?: boolean; color?: [number, number, number]; indent?: number; lineHeight?: number }) => {
    const size = opts?.size ?? 9.5;
    const indent = opts?.indent ?? 0;
    const lh = opts?.lineHeight ?? 4.2;
    const style = opts?.bold && opts?.italic ? 'bolditalic' : opts?.bold ? 'bold' : opts?.italic ? 'italic' : 'normal';
    doc.setFont(fontBase, style);
    doc.setFontSize(size);
    doc.setTextColor(...(opts?.color ?? bodyRgb));
    const lines = doc.splitTextToSize(text, contentWidth - indent);
    for (const line of lines) {
      ensureSpace(lh + 1);
      doc.text(line, marginX + indent, y);
      y += lh;
    }
  };

  const drawBullet = (text: string) => {
    const lh = 4.1;
    doc.setFont(fontBase, 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...bodyRgb);
    const lines = doc.splitTextToSize(text, contentWidth - 5.5);
    ensureSpace(lines.length * lh + 1);
    doc.text('•', marginX + 1.5, y);
    for (let i = 0; i < lines.length; i++) {
      if (i > 0) ensureSpace(lh + 1);
      doc.text(lines[i], marginX + 5.2, y);
      y += lh;
    }
  };

  // ── Header Banner ──
  if (isModern) {
    doc.setFillColor(239, 246, 255);
    doc.rect(marginX, y - 4, contentWidth, 23, 'F');
    y += 1;
  }

  doc.setFont(fontBase, 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...primaryRgb);
  doc.text(resume.header.fullName.toUpperCase(), pageWidth / 2, y, { align: 'center' });
  y += 5.5;

  if (resume.header.headline) {
    doc.setFont(fontBase, 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(...mutedRgb);
    const hl = doc.splitTextToSize(resume.header.headline, contentWidth - 10);
    doc.text(hl[0], pageWidth / 2, y, { align: 'center' });
    y += 4.5;
  }

  const contactParts = [
    resume.header.email,
    resume.header.phone && resume.header.phone !== '+91 —' ? resume.header.phone : '',
    resume.header.location,
    `Roll No: ${resume.header.rollNo}`,
  ].filter(Boolean);
  doc.setFont(fontBase, 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...bodyRgb);
  doc.text(contactParts.join('  |  '), pageWidth / 2, y, { align: 'center' });
  y += 4;

  const linkParts = [
    resume.header.links?.github ? `GitHub: ${resume.header.links.github}` : '',
    resume.header.links?.linkedin ? `LinkedIn: ${resume.header.links.linkedin}` : '',
    resume.header.links?.portfolio ? `Portfolio: ${resume.header.links.portfolio}` : '',
  ].filter(Boolean);
  if (linkParts.length > 0) {
    doc.setFontSize(8.3);
    doc.setTextColor(37, 99, 235);
    doc.text(linkParts.join('  |  '), pageWidth / 2, y, { align: 'center' });
    y += 4;
  }

  if (isModern) y += 2;

  // ── Professional Summary ──
  if (resume.professionalSummary) {
    drawSectionHeader('Professional Summary');
    drawWrappedText(resume.professionalSummary, { size: 9.3, lineHeight: 4.1 });
  }

  // ── Education ──
  if (resume.education && resume.education.length > 0) {
    drawSectionHeader('Education');
    for (const edu of resume.education) {
      ensureSpace(12);
      doc.setFont(fontBase, 'bold');
      doc.setFontSize(9.8);
      doc.setTextColor(...bodyRgb);
      doc.text(edu.institution, marginX, y);
      doc.setFont(fontBase, 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...mutedRgb);
      doc.text(edu.period, pageWidth - marginX, y, { align: 'right' });
      y += 4.3;

      doc.setFont(fontBase, 'italic');
      doc.setFontSize(9.2);
      doc.setTextColor(...bodyRgb);
      doc.text(edu.degree, marginX, y);
      doc.setFont(fontBase, 'bold');
      doc.text(edu.scoreLabel, pageWidth - marginX, y, { align: 'right' });
      y += 4.3;

      for (const h of edu.highlights || []) {
        drawBullet(h);
      }
    }
  }

  // ── Technical Skills ──
  const skillGroups = [
    { label: 'Programming Languages', items: resume.technicalSkills?.languages || [] },
    { label: 'Frameworks & Libraries', items: resume.technicalSkills?.frameworksAndLibraries || [] },
    { label: 'Databases & Cloud', items: resume.technicalSkills?.databasesAndCloud || [] },
    { label: 'Tools & Core Engineering', items: resume.technicalSkills?.toolsAndCore || [] },
  ].filter((g) => g.items.length > 0);

  if (skillGroups.length > 0) {
    drawSectionHeader('Technical Skills');
    for (const g of skillGroups) {
      const prefix = `${g.label}: `;
      const value = g.items.join(', ');
      ensureSpace(5);
      doc.setFont(fontBase, 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...bodyRgb);
      const prefixWidth = doc.getTextWidth(prefix);
      const fullLines = doc.splitTextToSize(`${prefix}${value}`, contentWidth);
      if (fullLines.length === 1) {
        doc.text(prefix, marginX, y);
        doc.setFont(fontBase, 'normal');
        doc.text(value, marginX + prefixWidth, y);
        y += 4.2;
      } else {
        doc.text(prefix, marginX, y);
        doc.setFont(fontBase, 'normal');
        const restLines = doc.splitTextToSize(value, contentWidth - prefixWidth);
        doc.text(restLines[0], marginX + prefixWidth, y);
        y += 4.2;
        for (let i = 1; i < restLines.length; i++) {
          ensureSpace(4.2);
          doc.text(restLines[i], marginX + 3, y);
          y += 4.2;
        }
      }
    }
  }

  // ── Experience & Internships ──
  if (resume.experience && resume.experience.length > 0) {
    drawSectionHeader('Experience & Internships');
    for (const exp of resume.experience) {
      ensureSpace(11);
      doc.setFont(fontBase, 'bold');
      doc.setFontSize(9.7);
      doc.setTextColor(...bodyRgb);
      doc.text(`${exp.role} — ${exp.organization}`, marginX, y);
      doc.setFont(fontBase, 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...mutedRgb);
      doc.text(exp.period, pageWidth - marginX, y, { align: 'right' });
      y += 4.3;

      for (const b of exp.bullets || []) {
        drawBullet(b);
      }
      y += 1.2;
    }
  }

  // ── Projects ──
  if (resume.projects && resume.projects.length > 0) {
    drawSectionHeader('Academic & Technical Projects');
    for (const proj of resume.projects) {
      ensureSpace(12);
      doc.setFont(fontBase, 'bold');
      doc.setFontSize(9.7);
      doc.setTextColor(...bodyRgb);
      const stackText = proj.techStack?.length > 0 ? `  [${proj.techStack.join(', ')}]` : '';
      doc.text(`${proj.title}`, marginX, y);
      if (stackText) {
        const titleW = doc.getTextWidth(proj.title);
        doc.setFont(fontBase, 'italic');
        doc.setFontSize(8.7);
        doc.setTextColor(...mutedRgb);
        doc.text(stackText, marginX + titleW + 1, y);
      }
      y += 4.2;

      if (proj.githubUrl || proj.liveUrl) {
        doc.setFont(fontBase, 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(37, 99, 235);
        const urls = [proj.githubUrl ? `Repo: ${proj.githubUrl}` : '', proj.liveUrl ? `Live: ${proj.liveUrl}` : '']
          .filter(Boolean)
          .join('  |  ');
        doc.text(urls, marginX, y);
        y += 3.9;
      }

      for (const b of proj.bullets || []) {
        drawBullet(b);
      }
      y += 1.2;
    }
  }

  // ── Certifications ──
  if (resume.certifications && resume.certifications.length > 0) {
    drawSectionHeader('Certifications & Verified Credentials');
    for (const cert of resume.certifications) {
      const line = `${cert.title} — ${cert.issuingOrg}${cert.issueDate ? ` (${cert.issueDate})` : ''}${cert.credentialId ? ` [ID: ${cert.credentialId}]` : ''}`;
      drawBullet(line);
    }
  }

  // ── Achievements & Campus Activity ──
  if (resume.achievementsAndActivity && resume.achievementsAndActivity.length > 0) {
    drawSectionHeader('Achievements, Coding & Co-Curricular Activity');
    for (const item of resume.achievementsAndActivity) {
      drawBullet(item);
    }
  }

  const safeName = resume.header.fullName.replace(/[^a-zA-Z0-9]+/g, '_');
  const safeRoll = resume.header.rollNo.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`${safeRoll}_${safeName}_Resume.pdf`);
}

/**
 * Generates and downloads an editable Microsoft Word (.doc) resume file.
 */
export function downloadResumeDoc(resume: ResumeData) {
  const esc = (s: string) =>
    (s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const skillsHtml = [
    resume.technicalSkills?.languages?.length
      ? `<p><b>Languages:</b> ${esc(resume.technicalSkills.languages.join(', '))}</p>`
      : '',
    resume.technicalSkills?.frameworksAndLibraries?.length
      ? `<p><b>Frameworks &amp; Libraries:</b> ${esc(resume.technicalSkills.frameworksAndLibraries.join(', '))}</p>`
      : '',
    resume.technicalSkills?.databasesAndCloud?.length
      ? `<p><b>Databases &amp; Cloud:</b> ${esc(resume.technicalSkills.databasesAndCloud.join(', '))}</p>`
      : '',
    resume.technicalSkills?.toolsAndCore?.length
      ? `<p><b>Tools &amp; Core Engineering:</b> ${esc(resume.technicalSkills.toolsAndCore.join(', '))}</p>`
      : '',
  ].join('');

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${esc(resume.header.fullName)} Resume</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; color: #111827; line-height: 1.35; margin: 28px; }
  h1 { text-align: center; font-size: 18pt; margin-bottom: 4px; color: #1e3a8a; text-transform: uppercase; }
  .sub { text-align: center; font-size: 9.5pt; color: #4b5563; margin-bottom: 10px; }
  h2 { font-size: 11pt; color: #1e3a8a; border-bottom: 1px solid #93c5fd; padding-bottom: 2px; margin-top: 12px; margin-bottom: 6px; text-transform: uppercase; }
  ul { margin: 3px 0 8px 18px; padding: 0; }
  li { margin-bottom: 2px; }
  p { margin: 2px 0; }
</style>
</head>
<body>
  <h1>${esc(resume.header.fullName)}</h1>
  <div class="sub">
    ${esc(resume.header.headline)}<br/>
    ${esc([resume.header.email, resume.header.phone, resume.header.location, 'Roll No: ' + resume.header.rollNo].filter(Boolean).join(' | '))}<br/>
    ${esc([resume.header.links?.github, resume.header.links?.linkedin, resume.header.links?.portfolio].filter(Boolean).join(' | '))}
  </div>

  <h2>Professional Summary</h2>
  <p>${esc(resume.professionalSummary)}</p>

  <h2>Education</h2>
  ${resume.education
    .map(
      (e) => `<p><b>${esc(e.institution)}</b> (${esc(e.period)})<br/><i>${esc(e.degree)}</i> — <b>${esc(e.scoreLabel)}</b></p><ul>${(e.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('')}</ul>`,
    )
    .join('')}

  ${skillsHtml ? `<h2>Technical Skills</h2>${skillsHtml}` : ''}

  ${
    resume.experience?.length
      ? `<h2>Experience &amp; Internships</h2>${resume.experience
          .map(
            (ex) => `<p><b>${esc(ex.role)}</b> — ${esc(ex.organization)} (${esc(ex.period)})</p><ul>${(ex.bullets || []).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`,
          )
          .join('')}`
      : ''
  }

  ${
    resume.projects?.length
      ? `<h2>Projects</h2>${resume.projects
          .map(
            (p) => `<p><b>${esc(p.title)}</b> ${p.techStack?.length ? `[${esc(p.techStack.join(', '))}]` : ''}</p><ul>${(p.bullets || []).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`,
          )
          .join('')}`
      : ''
  }

  ${
    resume.certifications?.length
      ? `<h2>Certifications</h2><ul>${resume.certifications
          .map(
            (c) => `<li><b>${esc(c.title)}</b> — ${esc(c.issuingOrg)}${c.issueDate ? ` (${esc(c.issueDate)})` : ''}${c.credentialId ? ` [ID: ${esc(c.credentialId)}]` : ''}</li>`,
          )
          .join('')}</ul>`
      : ''
  }

  ${
    resume.achievementsAndActivity?.length
      ? `<h2>Achievements &amp; Campus Activity</h2><ul>${resume.achievementsAndActivity.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`
      : ''
  }
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = resume.header.fullName.replace(/[^a-zA-Z0-9]+/g, '_');
  const safeRoll = resume.header.rollNo.replace(/[^a-zA-Z0-9]+/g, '_');
  a.href = url;
  a.download = `${safeRoll}_${safeName}_Resume.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
