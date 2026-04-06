import { useQuery } from '@tanstack/react-query'
import { fetchDirectoryListing } from '../api/client'
import { useSrcConfig } from './useSrcConfig'
import { stripSrcPrefix } from '../utils/fileUtils'

export function useDirectoryListing(dirPath: string, enabled = true) {
  const { config, isSrcConfigured } = useSrcConfig()

  // Strip src/ prefix: if srcRoot points to the src/ directory, paths
  // like "tools/BashTool" (already stripped by ModuleDetailPage) are correct.
  // But strip it again to be safe.
  const apiPath = stripSrcPrefix(dirPath, config.srcRoot)

  return useQuery({
    queryKey: ['directory', apiPath],
    queryFn: () => fetchDirectoryListing(apiPath),
    enabled: isSrcConfigured && enabled,
  })
}
