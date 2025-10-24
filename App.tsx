
import React, { useEffect, useMemo, useState, FC, PropsWithChildren, ChangeEvent, ReactNode } from "react";
import { Moon, Sun, Download, FileText, Copy, Eye, Wand2, Bot, Clapperboard } from "lucide-react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { marked } from "marked";
import { Basics, Education, ExperienceEntry, Extras, Project, SkillSet } from "./types";
import { TABS, SENIORITY_LEVELS } from "./constants";
import { generateResumeStream } from "./services/geminiService";

// --- UI Components (defined outside main App to prevent re-renders) ---

const Chip: FC<PropsWithChildren<{}>> = ({ children }) => (
  <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium dark:border-zinc-700 border-zinc-300 bg-white/60 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-200">
    {children}
  </span>
);

interface SectionCardProps {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}

const SectionCard: FC<SectionCardProps> = ({ title, children, actions }) => (
  <div className="rounded-2xl border dark:border-zinc-800 border-zinc-200 bg-white/70 dark:bg-zinc-900/70 shadow-sm p-5 backdrop-blur-sm">
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-lg font-semibold text-zinc-800 dark:text-zinc-100">{title}</h2>
      <div className="flex items-center gap-2">{actions}</div>
    </div>
    <div className="space-y-4">{children}</div>
  </div>
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

const Input: FC<InputProps> = ({ label, ...props }) => (
  <label className="block">
    <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300 mb-1 block">{label}</span>
    <input {...props} className="w-full rounded-lg border dark:border-zinc-700 border-zinc-300 bg-transparent px-3 py-2 text-zinc-800 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow" />
  </label>
);

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    label: string;
}
const TextArea: FC<TextAreaProps> = ({ label, rows = 4, ...props }) => (
  <label className="block">
    <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300 mb-1 block">{label}</span>
    <textarea rows={rows} {...props} className="w-full rounded-lg border dark:border-zinc-700 border-zinc-300 bg-transparent px-3 py-2 text-zinc-800 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-indigo-500 transition-shadow" />
  </label>
);

// --- Main App ---
export default function ResumeBuilderApp() {
  const [theme, setTheme] = useState("dark");

  // Form state
  const [basics, setBasics] = useState<Basics>({ name: "", location: "", email: "", phone: "", links: "", role: "Full-Stack Developer", level: "Intern" });
  const [summary, setSummary] = useState("");
  const [skills, setSkills] = useState<SkillSet>({ primary: "HTML, CSS, JavaScript, React, Node.js", secondary: "Python, SQL", tools: "Git, Docker, Figma" });
  const [experience, setExperience] = useState<ExperienceEntry[]>([{ company: "", title: "", dates: "", bullets: "" }]);
  const [projects, setProjects] = useState<Project[]>([{ name: "Portfolio Website", stack: "React, Tailwind CSS", details: "A personal website to showcase my projects and skills.", link: "" }]);
  const [education, setEducation] = useState<Education>({ degree: "B.S. in Computer Science", institution: "State University", years: "2020–2024" });
  const [extras, setExtras] = useState<Extras>({ certs: "", leadership: "" });
  const [jd, setJd] = useState("");
  const [activeTab, setActiveTab] = useState("Basics");

  // AI Generation State
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [generatedContent, setGeneratedContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outputTab, setOutputTab] = useState<'md' | 'txt'>('md');

  // Theme persistence
  useEffect(() => {
    const savedTheme = localStorage.getItem("resume_theme") || "dark";
    setTheme(savedTheme);
  }, []);
  
  useEffect(() => {
    localStorage.setItem("resume_theme", theme);
    if (theme === "dark") document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === "light" ? "dark" : "light"));

  const builtPrompt = useMemo(() => {
    const expBlocks = experience.filter(e => e.company || e.title).map(e => `- ${e.company} | ${e.title} | ${e.dates}\n  ${e.bullets.split("\n").filter(Boolean).map(b => `- ${b}`).join("\n  ")}`).join("\n\n");
    const projBlocks = projects.filter(p => p.name).map(p => `- ${p.name} | ${p.stack}${p.link ? ` | ${p.link}` : ""}\n  - ${p.details}`).join("\n\n");
    return `You are an expert resume writer and ATS optimizer. Your task is to generate a polished, professional, single-page resume in both Markdown and Plain Text formats based on the user's input. Adhere to the following instructions precisely.

### Instructions:
- Generate two versions of the resume: one in **Markdown** and one in **Plain Text**.
- Use the headers \`# Resume (Markdown)\` and \`# Resume (Plain Text)\` to separate the two versions.
- The entire resume must fit on a single page, especially if the seniority is Intern or Entry-level.
- Use strong action verbs to start bullet points. Quantify achievements with metrics (e.g., %, $, time saved) wherever possible.
- Do not use personal pronouns (I, me, my).
- The output should be clean, professional, and easily parsable by Applicant Tracking Systems (ATS).

### User Inputs:
- Name: ${basics.name}
- Location: ${basics.location}
- Contact: ${basics.email}, ${basics.phone}
- Links: ${basics.links}
- Target Role: ${basics.role}
- Seniority: ${basics.level}
- Summary Cues: ${summary || "(none)"}
- Skills:
  - Primary: ${skills.primary}
  - Secondary: ${skills.secondary}
  - Tools: ${skills.tools}
- Experience:
${expBlocks || "(none provided)"}
- Projects:
${projBlocks || "(none provided)"}
- Education: ${education.degree}, ${education.institution}, ${education.years}
- Certifications/Awards: ${extras.certs || "(none)"}
- Leadership/Volunteering: ${extras.leadership || "(none)"}
- Job Description to Tailor (optional):
${jd || "(none provided)"}

### Output Format:
Your final output MUST follow this structure exactly:

# Resume (Markdown)
---
[Full resume content in Markdown format here]
---

# Resume (Plain Text)
---
[Full resume content in Plain Text format here]
---`;
  }, [basics, summary, skills, experience, projects, education, extras, jd]);
  
  const handleGenerateResume = async () => {
    setIsLoading(true);
    setError(null);
    setGeneratedContent('');
    try {
      const stream = generateResumeStream(builtPrompt);
      for await (const chunk of stream) {
        setGeneratedContent(prev => prev + chunk);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const { markdown, plainText } = useMemo(() => {
    const parts = generatedContent.split(/# Resume \(Plain Text\)/i);
    const mdPart = (parts[0] || '').replace(/# Resume \(Markdown\)/i, '').replace(/---/g, '').trim();
    const txtPart = (parts[1] || '').replace(/---/g, '').trim();
    return { markdown: mdPart, plainText: txtPart };
  }, [generatedContent]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => alert("Copied to clipboard!"));
  };

  const handleDownloadPdf = async () => {
    if (!markdown) return;
    setIsDownloadingPdf(true);
    
    // 1. Create a temporary element to render the markdown
    const renderContainer = document.createElement('div');
    renderContainer.id = 'pdf-render-container';
    
    // 2. Convert markdown to HTML
    const dirtyHtml = await marked.parse(markdown);
    renderContainer.innerHTML = dirtyHtml; // Use a sanitizer in a real-world app
    
    // 3. Style the container for A4 printing
    const style = document.createElement('style');
    style.innerHTML = `
      #pdf-render-container {
        position: absolute;
        left: -9999px;
        top: 0;
        width: 210mm; /* A4 width */
        padding: 20mm;
        box-sizing: border-box;
        background: white;
        color: black;
        font-family: ui-sans-serif, system-ui, sans-serif;
        font-size: 10pt;
        line-height: 1.5;
      }
      #pdf-render-container h1, #pdf-render-container h2, #pdf-render-container h3 {
        color: black;
        margin-top: 1.2em;
        margin-bottom: 0.5em;
        font-weight: 600;
      }
      #pdf-render-container h1 { font-size: 24pt; }
      #pdf-render-container h2 { font-size: 14pt; border-bottom: 1px solid #ccc; padding-bottom: 2px; }
      #pdf-render-container h3 { font-size: 12pt; }
      #pdf-render-container ul { padding-left: 20px; list-style-type: disc; }
      #pdf-render-container p { margin: 0; }
    `;
    
    document.head.appendChild(style);
    document.body.appendChild(renderContainer);

    try {
        // 4. Use html2canvas to capture the element
        const canvas = await html2canvas(renderContainer, { scale: 3, useCORS: true });
        
        // 5. Create PDF using jspdf
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({
            orientation: 'p',
            unit: 'mm',
            format: 'a4'
        });
        
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
        
        // 6. Save the PDF
        pdf.save(`resume_${basics.name.replace(/\s+/g, '_') || 'download'}.pdf`);

    } catch (e) {
        console.error("Error generating PDF:", e);
        setError("Could not generate PDF.");
    } finally {
        // 7. Cleanup
        document.body.removeChild(renderContainer);
        document.head.removeChild(style);
        setIsDownloadingPdf(false);
    }
  };


  // Generic state updater for arrays of objects
  const handleArrayChange = <T,>(
    setter: React.Dispatch<React.SetStateAction<T[]>>,
    index: number,
    field: keyof T,
    value: string
  ) => {
    setter(prev => {
      const newArr = [...prev];
      newArr[index] = { ...newArr[index], [field]: value };
      return newArr;
    });
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-100 font-sans">
      <header className="sticky top-0 z-30 backdrop-blur-lg supports-[backdrop-filter]:bg-zinc-50/60 dark:supports-[backdrop-filter]:bg-zinc-950/60 border-b border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 grid place-items-center text-white font-bold text-lg"><Bot size={20}/></div>
            <div>
              <div className="font-semibold">AI Resume Builder</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Powered by Gemini</div>
            </div>
          </div>
          <button onClick={toggleTheme} className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors">
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-4">
            {TABS.map((t) => (
              <button key={t} onClick={() => setActiveTab(t)} className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${activeTab === t ? "bg-indigo-600 text-white" : "hover:bg-zinc-200 dark:hover:bg-zinc-800"}`}>
                {t}
              </button>
            ))}
          </div>

          {activeTab === "Basics" && <SectionCard title="Basics">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Full Name" value={basics.name} onChange={(e) => setBasics({ ...basics, name: e.target.value })} />
              <Input label="Location (City, Country)" value={basics.location} onChange={(e) => setBasics({ ...basics, location: e.target.value })} />
              <Input label="Email" type="email" value={basics.email} onChange={(e) => setBasics({ ...basics, email: e.target.value })} />
              <Input label="Phone" type="tel" value={basics.phone} onChange={(e) => setBasics({ ...basics, phone: e.target.value })} />
              <Input label="Links (comma-separated)" value={basics.links} onChange={(e) => setBasics({ ...basics, links: e.target.value })} />
              <Input label="Target Role" value={basics.role} onChange={(e) => setBasics({ ...basics, role: e.target.value })} />
              <label className="block"><span className="text-sm font-medium text-zinc-600 dark:text-zinc-300 mb-1 block">Seniority</span>
                <select value={basics.level} onChange={(e) => setBasics({ ...basics, level: e.target.value })} className="w-full rounded-lg border dark:border-zinc-700 border-zinc-300 bg-transparent px-3 py-2">
                  {SENIORITY_LEVELS.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>
            </div>
            <TextArea label="(Optional) Summary Hints" value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} placeholder="e.g., emphasize teamwork, passion for AI, etc."/>
          </SectionCard>}

          {activeTab === "Skills" && <SectionCard title="Skills">
            <TextArea label="Primary Skills" value={skills.primary} onChange={(e) => setSkills({ ...skills, primary: e.target.value })} />
            <TextArea label="Secondary Skills" value={skills.secondary} onChange={(e) => setSkills({ ...skills, secondary: e.target.value })} />
            <TextArea label="Tools / Platforms" value={skills.tools} onChange={(e) => setSkills({ ...skills, tools: e.target.value })} />
          </SectionCard>}

          {activeTab === "Experience" && <SectionCard title="Work Experience" actions={<button onClick={() => setExperience([...experience, { company: "", title: "", dates: "", bullets: "" }])} className="text-sm px-3 py-1.5 rounded-lg border dark:border-zinc-700 border-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">+ Add</button>}>
            <div className="space-y-4">
              {experience.map((e, idx) => (<div key={idx} className="rounded-xl border dark:border-zinc-800 border-zinc-200 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input label="Company" value={e.company} onChange={ev => handleArrayChange(setExperience, idx, 'company', ev.target.value)} />
                  <Input label="Title" value={e.title} onChange={ev => handleArrayChange(setExperience, idx, 'title', ev.target.value)} />
                  <Input label="Dates" value={e.dates} onChange={ev => handleArrayChange(setExperience, idx, 'dates', ev.target.value)} />
                </div>
                <TextArea label="Bullets (one per line)" rows={5} value={e.bullets} onChange={ev => handleArrayChange(setExperience, idx, 'bullets', ev.target.value)} />
              </div>))}
            </div>
          </SectionCard>}
          
          {activeTab === "Projects" && <SectionCard title="Projects" actions={<button onClick={() => setProjects([...projects, { name: "", stack: "", details: "", link: "" }])} className="text-sm px-3 py-1.5 rounded-lg border dark:border-zinc-700 border-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">+ Add</button>}>
            <div className="space-y-4">
                {projects.map((p, idx) => (<div key={idx} className="rounded-xl border dark:border-zinc-800 border-zinc-200 p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input label="Project Name" value={p.name} onChange={ev => handleArrayChange(setProjects, idx, 'name', ev.target.value)} />
                        <Input label="Stack" value={p.stack} onChange={ev => handleArrayChange(setProjects, idx, 'stack', ev.target.value)} />
                        <Input label="Link (optional)" value={p.link} onChange={ev => handleArrayChange(setProjects, idx, 'link', ev.target.value)} />
                    </div>
                    <TextArea label="Details" rows={3} value={p.details} onChange={ev => handleArrayChange(setProjects, idx, 'details', ev.target.value)} />
                </div>))}
            </div>
          </SectionCard>}
          
          {activeTab === "Education" && <SectionCard title="Education">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="Degree" value={education.degree} onChange={(e) => setEducation({ ...education, degree: e.target.value })} />
                <Input label="Institution" value={education.institution} onChange={(e) => setEducation({ ...education, institution: e.target.value })} />
                <Input label="Years" value={education.years} onChange={(e) => setEducation({ ...education, years: e.target.value })} />
            </div>
          </SectionCard>}
          
          {activeTab === "Extras" && <SectionCard title="Extras">
            <TextArea label="Certifications / Awards" value={extras.certs} onChange={(e) => setExtras({ ...extras, certs: e.target.value })} />
            <TextArea label="Leadership / Volunteering" value={extras.leadership} onChange={(e) => setExtras({ ...extras, leadership: e.target.value })} />
          </SectionCard>}

          {activeTab === "Tailor to JD" && <SectionCard title="Tailor to Job Description">
            <TextArea label="Paste Job Description" rows={12} value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste the full job description here..."/>
          </SectionCard>}
        </div>

        <div className="space-y-6 lg:sticky lg:top-24 h-max">
          <SectionCard title="AI Generation">
            <button onClick={handleGenerateResume} disabled={isLoading} className="w-full flex items-center justify-center gap-2 rounded-lg bg-indigo-600 text-white font-semibold py-2.5 px-4 hover:bg-indigo-700 disabled:bg-indigo-400 disabled:cursor-not-allowed transition-colors">
              <Wand2 size={16}/>
              {isLoading ? "Generating..." : "Generate with AI"}
            </button>
            {error && <div className="text-red-500 bg-red-500/10 p-3 rounded-lg text-sm">{error}</div>}
            
            {(generatedContent || isLoading) && (
              <div className="mt-4 border-t border-zinc-200 dark:border-zinc-800 pt-4">
                {isLoading && !generatedContent ? (
                    <div className="space-y-3 animate-pulse">
                        <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-1/4"></div>
                        <div className="h-3 bg-zinc-200 dark:bg-zinc-800 rounded w-full"></div>
                        <div className="h-3 bg-zinc-200 dark:bg-zinc-800 rounded w-5/6"></div>
                        <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-1/3 mt-4"></div>
                        <div className="h-3 bg-zinc-200 dark:bg-zinc-800 rounded w-full"></div>
                    </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                        <div className="flex gap-1 border border-zinc-200 dark:border-zinc-700 rounded-lg p-1">
                            <button onClick={() => setOutputTab('md')} className={`px-2 py-1 text-xs rounded-md ${outputTab === 'md' ? 'bg-zinc-200 dark:bg-zinc-700' : ''}`}>Markdown</button>
                            <button onClick={() => setOutputTab('txt')} className={`px-2 py-1 text-xs rounded-md ${outputTab === 'txt' ? 'bg-zinc-200 dark:bg-zinc-700' : ''}`}>Plain Text</button>
                        </div>
                        <div className="flex items-center gap-2">
                           <button onClick={handleDownloadPdf} disabled={!markdown || isDownloadingPdf} className="flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-lg border dark:border-zinc-700 border-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><Download size={12}/> {isDownloadingPdf ? "..." : "PDF"}</button>
                           <button onClick={() => copyToClipboard(outputTab === 'md' ? markdown : plainText)} className="flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-lg border dark:border-zinc-700 border-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"><Copy size={12}/> Copy</button>
                        </div>
                    </div>
                    <pre className="text-sm p-4 bg-zinc-100 dark:bg-zinc-900 rounded-lg max-h-96 overflow-y-auto whitespace-pre-wrap font-mono">{outputTab === 'md' ? markdown : plainText}</pre>
                  </div>
                )}
              </div>
            )}
          </SectionCard>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400 border-t border-zinc-200 dark:border-zinc-800 mt-8">
        Built with React, Tailwind CSS, and the Google Gemini API.
      </footer>
    </div>
  );
}
