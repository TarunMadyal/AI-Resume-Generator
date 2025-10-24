
export interface Basics {
  name: string;
  location: string;
  email: string;
  phone: string;
  links: string;
  role: string;
  level: string;
}

export interface SkillSet {
  primary: string;
  secondary: string;
  tools: string;
}

export interface ExperienceEntry {
  company: string;
  title: string;
  dates: string;
  bullets: string;
}

export interface Project {
  name: string;
  stack: string;
  details: string;
  link: string;
}

export interface Education {
  degree: string;
  institution: string;
  years: string;
}

export interface Extras {
  certs: string;
  leadership: string;
}
