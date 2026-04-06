import { useQuery } from '@tanstack/react-query'
import { fetchDocDirectoryListing } from '../api/client'
import { useSrcConfig } from './useSrcConfig'

export function useDocDirectoryListing(dirPath: string, enabled = true) {
  const { isDocConfigured } = useSrcConfig()

  return useQuery({
    queryKey: ['docDirectory', dirPath],
    queryFn: () => fetchDocDirectoryListing(dirPath),
    enabled: isDocConfigured && enabled,
  })
}
