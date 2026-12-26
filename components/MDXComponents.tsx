import TOCInline from 'pliny/ui/TOCInline'
import type { MDXComponents } from 'mdx/types'
import Image from './Image'
import CustomLink from './Link'
import TableWrapper from './TableWrapper'
import CodeBlock from './CodeBlock'
import JourneyTimeline from './about/JourneyTimeline'
import PlatformStrip from './about/PlatformStrip'
import WorkPool from './about/WorkPool'

export const components: MDXComponents = {
  Image,
  TOCInline,
  a: CustomLink,
  pre: CodeBlock,
  table: TableWrapper,
  JourneyTimeline,
  PlatformStrip,
  WorkPool,
}
