import { notFound } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { getChineseDesignerPage } from "./chineseDesignerPage.functions";
import { getDesignerHead } from "./designerSeo.functions";
import { queryKeys } from "./queryKeys";
import { designerContentSourceHash } from "./designerContentTranslation";

export async function loadChineseDesigner(slug: string, queryClient: QueryClient) {
  const [page, seo] = await Promise.all([
    queryClient.ensureQueryData({ queryKey: ["chinese-designer-page", slug],
      queryFn: () => getChineseDesignerPage({ data: { slug } }), staleTime: 300_000 }),
    getDesignerHead({ data: { slug, language: "zh-CN" } }),
  ]);
  if (!page || !seo) throw notFound();
  queryClient.setQueryData(queryKeys.designer(slug, false), page.designer);
  queryClient.setQueryData(["designer-content-translation", page.designer.id, designerContentSourceHash(page.designer)], page.translation);
  return { seo };
}