import { expect, it } from 'vitest';
import { catalog, type Listing } from './catalog';

it('separates first publication from updates and downloads without changing the source list', () => {
  const packages = ['Rain','Wind','Tide'].map((name,i)=>({
    name, tags:['光影'], id:name, category:i===1?'workbench-tool':'theme-shader',
    publishedAt:['01','03','02'][i],updatedAt:['05','03','04'][i],downloads:i
  } as Listing));
  expect(catalog(packages,'all','光影','published')[0]?.name).toBe('Wind');
  expect(catalog(packages,'all','','updated')[0]?.name).toBe('Rain');
  expect(catalog(packages,'all','','downloads')[0]?.name).toBe('Tide');
  expect(catalog(packages,'theme-shader','  RAIN ','published')).toEqual([packages[0]]);
  expect(packages[0]?.name).toBe('Rain');
});
