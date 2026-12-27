import '@fontsource/amiri/latin-400.css';
import '@fontsource/amiri/latin-ext-400.css';
import { h } from './dom.js';
import { text, getLanguage, onLanguage, setLanguage, LANGUAGES, ROAD_TITLE } from './text.js';

const SOFTWARE = [
  ['three.js', 'MIT', 'https://threejs.org'],
  ['Vite', 'MIT', 'https://vite.dev'],
  ['Amiri', 'SIL OFL 1.1', 'https://github.com/aliftype/amiri'],
];

const SPEECH = [
  ['Kokoro 82M', 'Apache 2.0', 'https://huggingface.co/hexgrad/Kokoro-82M'],
  ['Chatterbox', 'MIT', 'https://github.com/resemble-ai/chatterbox'],
  ['Uzbek Chatterbox', 'MIT', 'https://huggingface.co/Abduqayum/uzbek-tts-natural-speech-chatterbox'],
];

/** The notices are given in the words their owners ask for. */
const MAP_DATA = [
  {
    name: 'EOxCloudless 2016',
    url: 'https://cloudless.eox.at',
    notice:
      'EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), ' +
      'Creative Commons Attribution 4.0 International License.',
  },
  {
    name: 'Copernicus DEM GLO-90',
    url:
      'https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/' + 'collections-description/COP-DEM',
    notice:
      'Produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 ' +
      'provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the ' +
      'Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM™-90.',
  },
  { name: 'Natural Earth', url: 'https://www.naturalearthdata.com', notice: 'Public domain.' },
];

const languageButton = ([code, name]) =>
  h(
    'button.link',
    {
      type: 'button',
      lang: code,
      ariaPressed: String(code === getLanguage()),
      onclick: () => setLanguage(code),
    },
    name,
  );
const software = ([name, licence, url]) => h('li', {}, h('a.link', { href: url }, name), ` (${licence})`);
const source = ({ url, name, notice }) => h('li', {}, h('a.link', { href: url }, name), `. ${notice}`);

function build() {
  const t = text('creditsPage'),
    name = ROAD_TITLE[getLanguage()].title;
  document.documentElement.lang = getLanguage();
  document.title = `${text('credits')}: ${name}`;
  const part = (title, ...inside) => h('section', {}, h('h2', {}, title), ...inside);
  document
    .getElementById('credits')
    .replaceChildren(
      h('nav', {}, h('a.link', { href: './' }, t.back), h('span.languages', {}, Object.entries(LANGUAGES).map(languageButton))),
      h('h1', {}, name),
      part(t.made, h('p', {}, t.madeText)),
      part(t.history, h('p', {}, t.known), h('p', {}, t.guessed)),
      part(t.music, h('p', {}, t.musicText)),
      part(t.voices, h('p', {}, t.voicesText), h('ul', {}, SPEECH.map(software))),
      part(t.map, h('p', {}, t.mapText), h('ul', {}, MAP_DATA.map(source))),
      part(t.software, h('ul', {}, SOFTWARE.map(software)), h('p', {}, h('a.link', { href: 'third-party-licences.txt' }, t.licences))),
      part(t.reference, h('p', {}, t.referenceText)),
    );
}

onLanguage(build);
build();
