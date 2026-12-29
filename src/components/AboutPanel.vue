<script setup lang="ts">
/** AboutPanel.vue - What the data cover, how former countries are drawn, and where the data come from. */
import type { Dataset } from '../types/trades';

defineProps<{ datasets: Dataset[] }>();
defineEmits<{ (e: 'close'): void }>();
</script>

<template>
  <section class="panel about" aria-label="About the data">
    <header>
      <h2>About the data</h2>
      <button class="close" type="button" aria-label="Close the notes about the data" @click="$emit('close')">×</button>
    </header>
    <div class="text">
      <p>The map shows which places California traded with, not how much was traded.</p>
      <p v-for="dataset in datasets" :key="dataset.id"><b>{{ dataset.title }}</b> {{ dataset.description }}</p>
      <p>Many of the lists before 1989 describe a period rather than a single year, so they stay the same for several years. The number of partners rises sharply in 1989, when a more detailed source begins, so that jump is not all new trade. From then on, the data cover goods that passed through California's customs districts, including goods on their way to or from other states.</p>
      <p>For 1948 to 1962, the source covers exports of the entire United States. How its lists were limited to California, and where the imports for those years come from, is being confirmed.</p>

      <h3>Former countries</h3>
      <p>Partners keep the names used in the data. Former countries and colonies are drawn as the present-day countries that cover the same area, so Yugoslavia appears as seven. A few names remain in the data after the country or territory ended: British East Africa, East Germany, the Federation of Malaya, the Federation of Rhodesia and Nyasaland, South Yemen, and the Soviet Union.</p>

      <h3>Sources</h3>
      <ul>
        <li>Bukley, K. H. (1960). The overseas trade in New South Wales coal and the British shipping industry, 1860–1914. <cite>The Economic Record, 36</cite>(75), 393–413.</li>
        <li>California Board of State Harbor Commissioners. <cite>Foreign trade of San Francisco customs district</cite>.</li>
        <li>Fanning, L. M. (1926). Foreign trade in petroleum. <cite>The Annals of the American Academy of Political and Social Science, 127</cite>(1), 84–93.</li>
        <li>FoundSF. <cite>Tributary to San Francisco</cite>.</li>
        <li>Port of San Francisco. <cite>Weekly Commercial News</cite>, 1921–1932.</li>
        <li>San Francisco Chamber of Commerce. (ca. 1915). <cite>San Francisco, the financial, commercial and industrial metropolis of the Pacific Coast</cite>.</li>
        <li>US Bureau of the Census. <cite>United States exports of domestic and foreign merchandise: Commodity by country of destination</cite> (Report FT 410), 1948–1962. Department of Commerce.</li>
        <li>US Census Bureau. Trade data by customs district, from 1989, in part through the US International Trade Commission's DataWeb.</li>
      </ul>
      <p>Sources for 1963 to 1988 and for trade with other US states are being confirmed.</p>
    </div>
  </section>
</template>
