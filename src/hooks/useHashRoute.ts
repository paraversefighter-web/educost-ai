import { useEffect, useState } from 'react'
import { getRouteIdFromHash, type RouteId } from '../app/navigation'

function readRouteId(): RouteId {
  return getRouteIdFromHash(window.location.hash)
}

/**
 * Minimal hash-based routing so navigation works on refresh, deep links and
 * the browser back/forward buttons without an additional router dependency.
 */
export function useHashRoute(): RouteId {
  const [routeId, setRouteId] = useState<RouteId>(readRouteId)

  useEffect(() => {
    const handleHashChange = () => {
      setRouteId(readRouteId())
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return routeId
}
