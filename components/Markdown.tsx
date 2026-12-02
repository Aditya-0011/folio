import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";

import "@/components/markdown.css";

const EXTERNAL = /^(https?:)?\/\//i;
const IMAGE_HOSTS = ["res.cloudinary.com", "github.com"];
const IMAGE_HOST_SUFFIX = ".githubusercontent.com";
const EXTERNAL_REL = "noopener noreferrer nofollow";

function allowedImage(src: string) {
  try {
    const url = new URL(src);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return IMAGE_HOSTS.includes(host) || host.endsWith(IMAGE_HOST_SUFFIX);
  } catch {
    return false;
  }
}

const components: Components = {
  a: ({ href, title, children }) => {
    const external = typeof href === "string" && EXTERNAL.test(href);
    return (
      <a
        href={href}
        title={title}
        target={external ? "_blank" : undefined}
        rel={external ? EXTERNAL_REL : undefined}
      >
        {children}
      </a>
    );
  },
  img: ({ src, alt, title, width, height }) => {
    const source = typeof src === "string" ? src : "";
    if (!allowedImage(source)) {
      const label = alt || source || "Image";
      return EXTERNAL.test(source) ? (
        <a
          href={source}
          title={title}
          target="_blank"
          rel={EXTERNAL_REL}
          className="blocked-image"
        >
          {label}
        </a>
      ) : (
        <span className="blocked-image">{label}</span>
      );
    }
    return (
      <img
        src={source}
        alt={alt ?? ""}
        title={title}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
    );
  },
};

const remarkPlugins = [remarkGfm];
const rehypePlugins = [[rehypeHighlight, { detect: false }] as const];

export default function Markdown({ content }: { content: string }) {
  return (
    <div className="prose prose-neutral prose-invert markdown-body prose-headings:scroll-mt-20 prose-headings:font-semibold prose-headings:tracking-tight prose-a:text-violet-400 prose-a:underline-offset-2 hover:prose-a:text-violet-300 prose-code:before:content-none prose-code:after:content-none prose-pre:border prose-pre:border-white/10 prose-pre:bg-neutral-900 prose-img:rounded-lg prose-blockquote:border-violet-500/60 prose-hr:border-white/10 prose-th:text-left max-w-none wrap-break-word">
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins as never}
        components={components}
        skipHtml
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
