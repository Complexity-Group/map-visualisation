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
      <p>For some years, the available data cover the entire United States rather than California. In those years, the map assumes that California kept the partners it had in 1947, the last year before those data begin. This applies to exports from 1948 to 1988 for energy sources, and from 1948 to 1965 for energy uses. Trade with other US states is not part of this assumption.</p>

      <h3>Former countries</h3>
      <p>Former countries and colonies are listed only until the year they ended. They are drawn as the present-day countries that cover the same area, so Yugoslavia appears as seven. England, Scotland, and Wales are listed as the United Kingdom.</p>

      <h3>Sources</h3>
      <p>The years show which part of the data each source is noted for.</p>
      <ul>
        <li>Bukley, K. H. (1960). The overseas trade in New South Wales coal and the British shipping industry, 1860–1914. <cite>The Economic Record, 36</cite>(75), 393–413. <b>Energy sources, from 1861.</b></li>
        <li>California Board of State Harbor Commissioners. <cite>Foreign trade of San Francisco customs district</cite>. <b>Both tabs, 1938.</b></li>
        <li><cite>Exports of agricultural commodities produced in California</cite>. <b>Energy uses, 1978.</b></li>
        <li>Fanning, L. M. (1926). Foreign trade in petroleum. <cite>The Annals of the American Academy of Political and Social Science, 127</cite>(1), 84–93. <b>Energy sources, 1925.</b></li>
        <li>FoundSF. <cite>Tributary to San Francisco</cite>. <b>Energy sources (human labor), around 1914.</b></li>
        <li>Port of San Francisco. <cite>Weekly Commercial News</cite>. <b>Both tabs, 1921–1932.</b></li>
        <li>San Francisco Chamber of Commerce. (ca. 1915). <cite>San Francisco, the financial, commercial and industrial metropolis of the Pacific Coast</cite>. <b>Energy uses, 1914.</b></li>
        <li>US Census Bureau. Trade data by customs district, in part through the US International Trade Commission's DataWeb. <b>Both tabs, 1989–2025.</b></li>
      </ul>
      <p>The sources for the other years, and for trade with other US states, are being confirmed.</p>
    </div>
  </section>
</template>
