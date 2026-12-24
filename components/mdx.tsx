import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import type { MDXComponents } from 'mdx/types';
import { CodeRunner } from '@/components/interactive/CodeRunner';
import { RpcPlayground } from '@/components/interactive/RpcPlayground';
import { RestPlayground } from '@/components/interactive/RestPlayground';
import { LiveStatus } from '@/components/interactive/Live';
import { KeyLab } from '@/components/interactive/KeyLab';
import { RefFinder } from '@/components/interactive/RefFinder';
import { EpochClock } from '@/components/interactive/EpochClock';
import { ContractPlayground } from '@/components/interactive/ContractPlayground';
import { BarStepper } from '@/components/script/BarStepper';
import { FillLab } from '@/components/script/FillLab';
import { FnDemo } from '@/components/script/FnDemo';
import { FnIndex } from '@/components/script/FnIndex';
import { ScriptLab } from '@/components/script/ScriptLab';
import { Callout, Card, Cards } from '@/components/site/prose';
import { Table } from '@/components/site/Table';

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    table: Table,
    Callout,
    Card,
    Cards,
    Tab,
    Tabs,
    Step,
    Steps,
    Accordion,
    Accordions,
    CodeRunner,
    RpcPlayground,
    RestPlayground,
    LiveStatus,
    KeyLab,
    RefFinder,
    EpochClock,
    ContractPlayground,
    ScriptLab,
    BarStepper,
    FillLab,
    FnDemo,
    FnIndex,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
