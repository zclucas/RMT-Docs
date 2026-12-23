import fs from 'node:fs';
import path from 'node:path';
import {themes as prismThemes} from 'prism-react-renderer';
import remarkBreaks from 'remark-breaks';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import type {PluginOptions as SearchOptions} from '@easyops-cn/docusaurus-search-local';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

// 语言清单的唯一来源是 locales.json。加一门语言只需要往那个文件里加一项，
// 然后跑 npm run i18n:sync 生成译文；配置、翻译脚本、CI 读的都是同一份数据，
// 这里不写死任何语言代码。
type LocaleEntry = {
  code: string;
  label: string;
  htmlLang?: string;
  direction?: 'ltr' | 'rtl';
  // 是否打进离线包（打包进 RMT 客户端的那个），体积敏感的语言可以关掉
  offline?: boolean;
  versions?: string[];
};

const siteDir = process.cwd();
const localeList = JSON.parse(
  fs.readFileSync(path.join(siteDir, 'locales.json'), 'utf8'),
) as {defaultLocale: string; locales: LocaleEntry[]};

const {defaultLocale} = localeList;
const locales = localeList.locales.map((item) => item.code);
// 只有一门语言时不显示切换器，避免导航栏出现一个点了没反应的下拉
const hasMultipleLocales = locales.length > 1;
const locale = localeList.locales.find((item) => item.code === process.env.DOCUSAURUS_CURRENT_LOCALE);
// docs-release.yml 发布时会更新 lastVersion。测试版保持置顶。
const release = {lastVersion: '1.2.2'};
const snapshots = JSON.parse(fs.readFileSync(path.join(siteDir, 'versions.json'), 'utf8')) as string[];
const menuVersions = ['1.3', ...snapshots.filter((v) => v !== '1.3')];
const available = locale?.versions ?? menuVersions;
const defaultVersion = available.includes(release.lastVersion) ? release.lastVersion : available[0]!;
const home = defaultVersion === release.lastVersion ? '/' : `/${defaultVersion}/`;

const config: Config = {
  title: 'RMT 文档',
  tagline: 'RMT 帮助文档，含最新版与历史版本',
  favicon: 'img/favicon.ico',

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
    faster: true,
  },

  // Set the production url of your site here
  url: 'https://your-docusaurus-site.example.com',
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: '/',

  onBrokenLinks: 'warn',

  i18n: {
    defaultLocale,
    locales,
    // label 是语言切换器里显示的名字（各语言的自我称呼，不跟着界面语种变）
    localeConfigs: Object.fromEntries(
      localeList.locales.map((item) => [
        item.code,
        {
          label: item.label,
          htmlLang: item.htmlLang ?? item.code,
          direction: item.direction ?? 'ltr',
        },
      ]),
    ),
  },

  presets: [
    [
      'classic',
      {
        docs: {
          // 保留正文中的单次换行，让中文编号步骤和逐行说明分行显示。
          remarkPlugins: [remarkBreaks],
          sidebarPath: './sidebars.ts',
          // 正式版 1.2.2 放在网站根路径。1.3 是测试版，从 /1.3/ 进入。
          // 历史版本会自动以 /<版本号>/ 为前缀，不再额外包含 /docs/。
          routeBasePath: '/',
          lastVersion: defaultVersion,
          onlyIncludeVersions: locale?.versions,
          versions: {
            current: {
              label: '最新版',
            },
            ...Object.fromEntries(snapshots.map((v) => [v, {
              path: v === release.lastVersion ? '' : v,
              ...(v === '1.3' ? {label: '1.3 测试版'} : {}),
            }])),
          },
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  // 更新日志不随版本走：单独一个 docs 实例，全站只有一份，不进版本下拉。
  // 版本化只作用于上面的 preset docs，不会碰这个实例；离线包也不含它
  // （见 docusaurus.offline.config.ts 里的插件过滤）。
  plugins: [
    // 仅提供测试版的语言也要有可访问的语言首页，正文仍使用统一的 /1.3/ 路径。
    function localeHome() {
      return {
        name: 'rmt-locale-home',
        async postBuild({outDir, siteConfig}) {
          if (home === '/' || siteConfig.future.experimental_router === 'hash') return;
          fs.writeFileSync(
            path.join(outDir, 'index.html'),
            `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=.${home}"><a href=".${home}">RMT ${defaultVersion}</a>`,
          );
        },
      };
    },
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'changelog',
        remarkPlugins: [remarkBreaks],
        path: 'changelog',
        routeBasePath: 'changelog',
        // 单页文档，不需要侧边栏
        sidebarPath: false,
      },
    ],
  ],

  // 全局搜索：纯本地离线索引，中文用 jieba 分词，多版本文档一起索引
  // 选项见 https://github.com/easyops-cn/docusaurus-search-local
  themes: [
    [
      require.resolve('@easyops-cn/docusaurus-search-local'),
      {
        // 中文分词（内置 @node-rs/jieba），英文一并支持
        language: ['zh', 'en'],
        indexDocs: true,
        indexBlog: false,
        // / 是各版本文档，/changelog 是不分版本的更新日志
        docsRouteBasePath: ['/', '/changelog'],
        // 结果里显示所属版本/路径
        explicitSearchResultPath: true,
        highlightSearchTermsOnTargetPage: true,
        searchResultLimits: 10,
        searchResultContextMaxLength: 40,
        hashed: true,
        ignoreFiles: [/llms[^/]*\.txt$/],
      } satisfies SearchOptions,
    ],
  ],

  themeConfig: {
    image: 'img/docusaurus-social-card.jpg',
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: 'RMT 文档',
      logo: {
        alt: 'RMT Logo',
        src: 'img/rmt-logo.png',
        href: home,
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'rmtSidebar',
          position: 'left',
          label: '使用文档',
        },
        {
          to: '/changelog/',
          label: '更新日志',
          position: 'left',
        },
        {
          // 独立静态页面，不参与使用文档的版本化。
          // pathname:// 强制使用普通页面跳转，避免 SPA 路由接管静态页面。
          href: 'pathname:///supporters/',
          autoAddBaseUrl: false,
          target: '_blank',
          label: '支持者星空',
          position: 'left',
        },
        // 语言切换器：locales.json 里不止一门语言时才出现
        ...(hasMultipleLocales
          ? [{type: 'localeDropdown' as const, position: 'right' as const}]
          : []),
        {
          type: 'docsVersionDropdown',
          position: 'right',
          versions: menuVersions.filter((v) => available.includes(v)),
          // 没有译文的旧版本直接打开简体中文首页。
          dropdownItemsAfter: menuVersions.filter((v) => !available.includes(v)).map((v) => ({
            label: v,
            autoAddBaseUrl: false,
            target: '_self',
            to: v === release.lastVersion ? 'pathname:///' : `pathname:///${v}/`,
          })),
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: '文档',
          items: [
            {
              label: '使用文档',
              to: home,
            },
            {
              label: '指令手册',
              to: `${home}commands/`,
            },
            {
              label: '常见问题',
              to: `${home}faq/`,
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} RMT. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
