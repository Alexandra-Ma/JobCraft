"use client";

import {
  BookOpen,
  Briefcase,
  Columns3,
  Download,
  FileText,
  FolderKanban,
  GraduationCap,
  House,
  ListChecks,
  LogOut,
  type LucideIcon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Send,
  Settings,
  Sparkles,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/admin/actions";
import {
  annoncesPath,
  candidaturesPath,
  corpusPath,
  currentHref,
  cvPath,
  kanbanPath,
  type Section,
  searchesPath,
  settingsPath,
} from "@/admin/sections";
import { ThemeToggle } from "@/components/theme-toggle";
import { openPalette, useOpenShortcut } from "./command-palette";
import { useUnseenGenerations } from "./generations";
import { bottomBar } from "./save-bar";

const homePath = "/admin";
const collapsedKey = "cv-admin-sidebar-collapsed";

const icons: Record<string, LucideIcon> = {
  "/admin/profil-et-contact": UserRound,
  "/admin/experiences": Briefcase,
  "/admin/competences": Sparkles,
  "/admin/formation": GraduationCap,
  "/admin/projets": FolderKanban,
  [cvPath]: FileText,
  [candidaturesPath]: ListChecks,
  [kanbanPath]: Columns3,
  [annoncesPath]: Newspaper,
  [searchesPath]: Search,
};

const isWithin = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const itemClass =
  "flex min-h-10 items-center gap-3 rounded-lg px-3 text-ink no-underline hover:bg-accent-soft hover:text-accent aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold aria-[current=page]:text-accent";

/** A sub-entry (Liste, Catégories): shorter than an entry. */
const subItemClass = itemClass.replace("min-h-10", "min-h-8");

/** The dot on an entry with something new, also said to screen readers. */
function NewDot() {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute top-2 left-7 size-2 rounded-full bg-accent shadow-[0_0_0_2px_var(--surface)]"
      />
      <span className="sr-only">, nouveau</span>
    </>
  );
}

/** One link of the sidebar; its label stays readable by screen readers when collapsed. */
function SidebarLink({
  href,
  label,
  spokenContext,
  count,
  icon: Icon,
  collapsed,
  current,
  dot = false,
}: Section & {
  icon: LucideIcon;
  collapsed: boolean;
  current: boolean;
  /** Something new to see there (a CV generated while away). */
  dot?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      title={collapsed ? label : undefined}
      className={`${itemClass} relative`}
    >
      <Icon
        aria-hidden="true"
        size={18}
        strokeWidth={1.8}
        className="shrink-0"
      />
      <span className={collapsed ? "sr-only" : "flex-1"}>
        {label}
        {spokenContext ? (
          <span className="sr-only"> {spokenContext}</span>
        ) : null}
      </span>
      {count === undefined ? null : (
        <span
          className={collapsed ? "sr-only" : "text-xs tabular-nums text-muted"}
        >
          {count}
        </span>
      )}
      {dot ? <NewDot /> : null}
    </Link>
  );
}

/** A titled group of the sidebar (Candidatures, Corpus), with its sub-entries. */
function SidebarGroup({
  title,
  sections,
  collapsed,
  pathname,
}: {
  title: string;
  sections: Section[];
  collapsed: boolean;
  pathname: string;
}) {
  const groupCurrent = currentHref(
    pathname,
    sections.map((section) => section.href),
  );
  return (
    <>
      <p
        className={
          collapsed
            ? "sr-only"
            : "mt-3 mb-0.5 px-3 text-xs font-semibold uppercase tracking-wider text-muted"
        }
      >
        {title}
      </p>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {sections.map(({ children, ...section }) => {
          // The most precise entry of the group is the current one.
          const within = section.href === groupCurrent;
          // Unfolded, the sub-entries carry the count and the current page.
          const unfolded = children !== undefined && !collapsed;
          const current = currentHref(
            pathname,
            (children ?? []).map((child) => child.href),
          );
          return (
            <li key={section.href}>
              <SidebarLink
                {...section}
                count={unfolded ? undefined : section.count}
                icon={icons[section.href] ?? BookOpen}
                collapsed={collapsed}
                current={within && !unfolded}
              />
              {unfolded ? (
                <ul className="m-0 mt-0.5 flex list-none flex-col gap-0.5 p-0 pl-8">
                  {children.map((child) => (
                    <li key={child.href}>
                      <Link
                        href={child.href}
                        aria-current={
                          child.href === current ? "page" : undefined
                        }
                        className={subItemClass}
                      >
                        <span className="flex-1">{child.label}</span>
                        {child.count === undefined ? null : (
                          <span className="text-xs tabular-nums text-muted">
                            {child.count}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** The permanent navigation of the Backoffice on large screens, collapsible to an icon rail. */
export function AdminSidebar({
  sections,
  cv,
  candidatures,
}: {
  /** The Corpus group. */
  sections: Section[];
  /** The CV, on their own: with the Candidatures, the heart of the Backoffice. */
  cv: Section;
  candidatures: Section[];
}) {
  const pathname = usePathname();
  const unseen = useUnseenGenerations();
  const [collapsed, setCollapsed] = useState(false);
  const shortcut = useOpenShortcut();

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(collapsedKey) === "true");
    } catch {}
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(collapsedKey, String(next));
    } catch {}
  };

  return (
    <aside
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col gap-3 border-r border-line bg-surface p-3 text-sm md:flex ${collapsed ? "w-[4.25rem]" : "w-60"}`}
    >
      <div className="flex items-center justify-between gap-2">
        {collapsed ? null : (
          <span className="px-3 font-semibold text-ink">Backoffice</span>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={
            collapsed ? "Déplier la navigation" : "Replier la navigation"
          }
          aria-expanded={!collapsed}
          className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-accent-soft hover:text-accent"
        >
          {collapsed ? (
            <PanelLeftOpen aria-hidden="true" size={18} />
          ) : (
            <PanelLeftClose aria-hidden="true" size={18} />
          )}
        </button>
      </div>
      <button
        type="button"
        onClick={openPalette}
        aria-keyshortcuts="Meta+K Control+K"
        title={collapsed ? `Rechercher (${shortcut})` : undefined}
        className={`${itemClass} w-full text-muted shadow-[0_0_0_1px_var(--line)]`}
      >
        <Search
          aria-hidden="true"
          size={18}
          strokeWidth={1.8}
          className="shrink-0"
        />
        <span className={collapsed ? "sr-only" : "flex-1 text-left"}>
          Rechercher
        </span>
        {collapsed ? null : (
          <span
            aria-hidden="true"
            className="rounded border border-line px-1.5 font-mono text-xs"
          >
            {shortcut}
          </span>
        )}
      </button>
      <nav
        aria-label="Navigation du Backoffice"
        className="flex flex-1 flex-col gap-0.5 overflow-y-auto"
      >
        <SidebarLink
          href={homePath}
          label="Accueil"
          icon={House}
          collapsed={collapsed}
          current={pathname === homePath}
        />
        <SidebarLink
          {...cv}
          icon={FileText}
          collapsed={collapsed}
          current={isWithin(pathname, cvPath)}
          dot={unseen}
        />
        <SidebarGroup
          title="Candidatures"
          sections={candidatures}
          collapsed={collapsed}
          pathname={pathname}
        />
        <SidebarGroup
          title="Corpus"
          sections={sections}
          collapsed={collapsed}
          pathname={pathname}
        />
      </nav>
      <div className="flex flex-col gap-0.5 border-t border-line-soft pt-2">
        <SidebarLink
          href={settingsPath}
          label="Réglages"
          icon={Settings}
          collapsed={collapsed}
          current={isWithin(pathname, settingsPath)}
        />
        {/* A plain link: the route answers with a file, not a page. */}
        <a
          href="/admin/export"
          download
          title={collapsed ? "Exporter (JSON)" : undefined}
          className={itemClass}
        >
          <Download
            aria-hidden="true"
            size={18}
            strokeWidth={1.8}
            className="shrink-0"
          />
          <span className={collapsed ? "sr-only" : ""}>Exporter (JSON)</span>
        </a>
        <form action={logout}>
          <button
            type="submit"
            title={collapsed ? "Se déconnecter" : undefined}
            className={`${itemClass} w-full`}
          >
            <LogOut
              aria-hidden="true"
              size={18}
              strokeWidth={1.8}
              className="shrink-0"
            />
            <span className={collapsed ? "sr-only" : ""}>Se déconnecter</span>
          </button>
        </form>
        <ThemeToggle />
      </div>
    </aside>
  );
}

const tabClass =
  "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted no-underline aria-[current=page]:text-accent";

/** The navigation of the Backoffice on small screens: a tab bar at the bottom. */
export function AdminTabBar({ sections }: { sections: Section[] }) {
  const pathname = usePathname();
  const unseen = useUnseenGenerations();
  const inCorpus =
    isWithin(pathname, corpusPath) ||
    sections.some((section) => isWithin(pathname, section.href));

  return (
    <nav
      aria-label="Navigation du Backoffice"
      {...{ [bottomBar]: "" }}
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <Link
        href={homePath}
        aria-current={pathname === homePath ? "page" : undefined}
        className={tabClass}
      >
        <House aria-hidden="true" size={20} strokeWidth={1.8} />
        Accueil
      </Link>
      <Link
        href={cvPath}
        aria-current={isWithin(pathname, cvPath) ? "page" : undefined}
        className={tabClass}
      >
        <span className="relative">
          <FileText aria-hidden="true" size={20} strokeWidth={1.8} />
          {unseen ? (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-1 size-2 rounded-full bg-accent shadow-[0_0_0_2px_var(--surface)]"
            />
          ) : null}
        </span>
        CV
        {unseen ? <span className="sr-only">, nouveau</span> : null}
      </Link>
      <Link
        href={kanbanPath}
        aria-current={
          isWithin(pathname, candidaturesPath) ||
          isWithin(pathname, annoncesPath)
            ? "page"
            : undefined
        }
        className={tabClass}
      >
        <Send aria-hidden="true" size={20} strokeWidth={1.8} />
        Candidatures
      </Link>
      <Link
        href={corpusPath}
        aria-current={inCorpus ? "page" : undefined}
        className={tabClass}
      >
        <BookOpen aria-hidden="true" size={20} strokeWidth={1.8} />
        Corpus
      </Link>
      <button
        type="button"
        onClick={openPalette}
        className={`${tabClass} bg-transparent`}
      >
        <Search aria-hidden="true" size={20} strokeWidth={1.8} />
        Rechercher
      </button>
    </nav>
  );
}
