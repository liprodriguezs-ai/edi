import { useMemo } from 'react'

import type { NavItem, NavSection } from '@/shared/hooks/useFilteredNavItems'
import { useFilteredNavSections } from '@/shared/hooks/useFilteredNavItems'
import { useMenu } from '@/shared/hooks/useMenu'
import type { IMenuItem, IMenuSystem } from '@/shared/interfaces/MenuSystem'
import { getIcon } from '@/shared/utils/iconMap'

/**
 * Convierte un item de la API (module o group) a NavItem.
 */
function systemItemToNavItem(item: IMenuItem): NavItem | null {
  if (item.type === 'module') {
    if (!item.route) return null
    return {
      title: item.name,
      url: item.route,
      icon: getIcon(item.icon),
      permissionEntity: item.permission_entity ?? undefined,
    }
  }

  const subItems = item.modules
    .filter((mod) => mod.route)
    .map((mod) => ({
      title: mod.name,
      url: mod.route!,
      icon: getIcon(mod.icon),
      permissionEntity: mod.permission_entity ?? undefined,
      group: mod.group ?? undefined,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'es'))

  if (subItems.length === 0) return null

  return {
    title: item.label,
    url: '#',
    icon: getIcon(item.icon),
    items: subItems,
  }
}

/**
 * Transforma los sistemas de la API en NavSection[] para el sidebar.
 * Cada sistema se convierte en una sección con label y sus items.
 */
function systemsToSections(systems: IMenuSystem[]): NavSection[] {
  return systems
    .map((system) => ({
      label: system.name,
      items: system.items.map(systemItemToNavItem).filter(Boolean) as NavItem[],
    }))
    .filter((section) => section.items.length > 0)
}

/**
 * Secciones de navegación (menú dinámico /api/menu),
 * ya filtradas por permisos/roles del usuario. Las consumen el sidebar
 * y la paleta de comandos (⌘K).
 */
export function useNavSections() {
  const { systems, isLoading } = useMenu()

  const sections = useMemo<NavSection[]>(() => {
    // Menú continuo: los sistemas se fusionan en una sola sección sin labels.
    // El orden entre sistemas y dentro de cada uno lo da el sort_order del backend.
    const systemItems = systemsToSections(systems).flatMap((section) => section.items)
    return [{ items: systemItems }]
  }, [systems])

  const filteredSections = useFilteredNavSections(sections)

  return { sections: filteredSections, isLoading }
}
