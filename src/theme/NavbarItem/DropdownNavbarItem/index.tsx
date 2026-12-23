import React from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useActiveDocContext} from '@docusaurus/plugin-content-docs/client';
import Original from '@theme-original/NavbarItem/DropdownNavbarItem';
import type {Props} from '@theme/NavbarItem/DropdownNavbarItem';
import languageConfig from '../../../../locales.json';

// 保留 Docusaurus 生成的链接、当前页和锚点，只过滤没有本版本译文的语言。
export default function DropdownNavbarItem(props: Props) {
  const {activeVersion} = useActiveDocContext('default');
  const {siteConfig, i18n} = useDocusaurusContext();
  const version = activeVersion?.name;
  if (!props.items.some((item) => item.lang)) {
    return <Original {...props} />;
  }
  if (siteConfig.future.experimental_router === 'hash') {
    // 每个离线语言包都有自己的 index.html，切换时保留对应页面的哈希路由。
    const root = i18n.currentLocale === i18n.defaultLocale ? '' : '../';
    const items = props.items.map((item) => {
      const code = i18n.locales.find((key) => i18n.localeConfigs[key]?.htmlLang === item.lang);
      if (!code || !item.to) return item;
      const dir = code === i18n.defaultLocale ? '' : `${code}/`;
      const route = item.to.replace(/^pathname:\/\//, '');
      return {...item, to: undefined, href: `pathname://${root}${dir}index.html#${route}`};
    });
    return <Original {...props} items={items} />;
  }
  if (!version) return <Original {...props} />;
  const items = props.items.filter((item) => {
    const locale = languageConfig.locales.find((entry) => (entry.htmlLang ?? entry.code) === item.lang);
    return !locale?.versions || locale.versions.includes(version);
  });
  return items.length > 1 ? <Original {...props} items={items} /> : null;
}
