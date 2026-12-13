// The one place `draft` and `visibility` take effect, for every authoring path (Micropub translates its fields into these at the edge).
//   draft: true            -> no output and out of every collection, except in serve/watch builds
//   visibility: 'unlisted' -> URL works, but out of every collection, feed and the sitemap, with noindex; never build-mode-gated
//   visibility: 'private'  -> written as draft: true by the endpoint, so nothing extra here
export const drafts = eleventyConfig => {
  const isUnlisted = data => data.visibility === 'unlisted';

  eleventyConfig.addGlobalData('eleventyComputed.permalink', function () {
    return data => {
      // Always skip during non-watch/serve builds
      if (data.draft && !process.env.BUILD_DRAFTS) {
        return false; // Ensure templates that use this handle it correctly
      }
      return data.permalink;
    };
  });

  // When `eleventyExcludeFromCollections` is true, the file is not included in any collections
  eleventyConfig.addGlobalData('eleventyComputed.eleventyExcludeFromCollections', function () {
    return data => {
      // Always exclude from non-watch/serve builds
      if (data.draft && !process.env.BUILD_DRAFTS) {
        return true;
      }

      // Unlisted: out of every collection (archives, feeds, firehose) in every build, while its permalink still works.
      if (isUnlisted(data)) {
        return true;
      }

      return data.eleventyExcludeFromCollections ?? false;
    };
  });

  // Unlisted posts also leave the sitemap (already true through the collections, but explicit); a value set elsewhere passes through.
  eleventyConfig.addGlobalData('eleventyComputed.excludeFromSitemap', function () {
    return data => {
      if (isUnlisted(data)) {
        return true;
      }
      return data.excludeFromSitemap ?? false;
    };
  });

  // Per-post noindex, read by head/meta-info.njk beside meta.noindexSite; unlisted posts keep it after the soft launch ends, and an explicit `noindex` passes through.
  eleventyConfig.addGlobalData('eleventyComputed.noindex', function () {
    return data => {
      if (isUnlisted(data)) {
        return true;
      }
      return data.noindex ?? false;
    };
  });

  eleventyConfig.on('eleventy.before', ({runMode}) => {
    // Set the environment variable
    if (runMode === 'serve' || runMode === 'watch') {
      process.env.BUILD_DRAFTS = true;
    }
  });
};
