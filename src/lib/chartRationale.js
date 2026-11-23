/**
 * Why each visualization was chosen, with a source for it.
 *
 * - `reason`   : why it suits THIS data (written for this app).
 * - `evidence` : what the source actually says, paraphrased. Nothing here claims
 *                more than the source does; limits are stated where they matter.
 * - `sources`  : links checked to resolve (DOIs checked against Crossref records).
 */

const EPA = {
  citation: 'U.S. EPA, AirNow: Air Quality Index (AQI) Basics',
  kind: 'Reference',
  url: 'https://www.airnow.gov/aqi/aqi-basics/',
  note: 'The category names, ranges and colours follow the official AQI scale.',
};

export const RATIONALE = {
  line: {
    title: 'Line chart',
    reason:
      'Each point is the average for one time period and the line joins them in order, so the trend and the repeating yearly pattern are easy to follow. A line does not have to start at zero, so small changes stay visible.',
    evidence:
      'Datawrapper’s guide says line charts are for showing how values develop over time, while bar or column charts are for showing how values differ between categories. It also notes that line charts, unlike bars, do not need a zero baseline.',
    sources: [{ citation: 'Datawrapper, “What to consider when creating line charts”', kind: 'Article', url: 'https://www.datawrapper.de/blog/line-charts' }],
  },

  bar: {
    title: 'Bar chart',
    reason:
      'This compares one number across separate groups (cities, countries, continents). The bars share the same zero line, so each difference is read as a length from the same start, and the groups are sorted so the ranking reads top to bottom.',
    evidence:
      'Cleveland & McGill (1984) ranked how accurately people read different chart encodings. Position along a common scale, which is what bars on a shared baseline give you, was judged most accurately, ahead of angle and area.',
    sources: [{ citation: 'Cleveland & McGill (1984), “Graphical Perception”, Journal of the American Statistical Association', kind: 'Study', url: 'https://doi.org/10.1080/01621459.1984.10478080' }],
  },

  donut: {
    title: 'Donut chart',
    reason:
      'Every record falls in exactly one AQI category and there are only six, so a donut shows each category’s share of the whole. The list beside it prints every percentage and count, so exact values never depend on judging angles.',
    evidence:
      'Spence & Lewandowsky (1991) compared pie and bar charts for showing proportions and found pies were no worse than bars, with both beating tables. This app only uses a donut when there are few categories.',
    sources: [
      { citation: 'Spence & Lewandowsky (1991), “Displaying proportions and percentages”, Applied Cognitive Psychology', kind: 'Study', url: 'https://doi.org/10.1002/acp.2350050106' },
      EPA,
    ],
  },

  stacked: {
    title: 'Stacked bar chart',
    reason:
      'Each column splits one group’s records into AQI categories, so you see both the group’s size and its category mix. The 100% view removes size differences so mixes compare fairly, and hovering shows exact counts and shares.',
    evidence:
      'Datawrapper’s guide says stacked columns show parts of a whole, but that columns which do not start at the same baseline are hard to compare, and only the bottom segment does. That is why a 100% view and exact tooltips are offered.',
    sources: [{ citation: 'Datawrapper, “What to consider when creating stacked column charts”', kind: 'Article', url: 'https://www.datawrapper.de/blog/stacked-column-charts' }, EPA],
  },

  histogram: {
    title: 'Histogram',
    reason:
      'A histogram groups one measure into equal-width ranges and counts the records in each. That shows where most values lie, how spread out they are and whether a long tail of extreme readings exists. The vertical line marks the median.',
    evidence:
      'The NIST/SEMATECH e-Handbook says the purpose of a histogram is to summarize the distribution of one variable, showing its centre, spread, skewness and outliers.',
    sources: [{ citation: 'NIST/SEMATECH e-Handbook of Statistical Methods, “Histogram”', kind: 'Reference', url: 'https://www.itl.nist.gov/div898/handbook/eda/section3/histogra.htm' }],
  },

  boxplot: {
    title: 'Box plot',
    reason:
      'A box plot condenses each group’s distribution into the middle 50% (the box), the median (the line) and the typical range (the whiskers). That lets many groups be compared side by side without drawing thousands of points for each.',
    evidence:
      'Krzywinski & Altman (2014) recommend box plots to show the spread and differences of samples, and note that they do not assume a particular distribution shape.',
    sources: [{ citation: 'Krzywinski & Altman (2014), “Visualizing samples with box plots”, Nature Methods', kind: 'Study', url: 'https://www.nature.com/articles/nmeth.2813' }],
  },

  scatter: {
    title: 'Scatter plot',
    reason:
      'The question is whether two measures move together. Each point is one record with one measure on each axis, so the direction and tightness of the cloud show the relationship. The trend line and Pearson r summarize it, and colour shows the continent.',
    evidence:
      'Friendly & Denis (2005) trace the history of the scatterplot and argue that its value lies in revealing regularity in data, helped by smoothing and other annotations such as trend lines.',
    sources: [{ citation: 'Friendly & Denis (2005), “The early origins and development of the scatterplot”, Journal of the History of the Behavioral Sciences', kind: 'Study', url: 'https://doi.org/10.1002/jhbs.20078' }],
  },

  heatmap: {
    title: 'Heatmap',
    reason:
      'Years run down and months run across, so every cell is one month. Reading across shows the yearly cycle and reading down shows whether a month changed from year to year. Darker means higher, and the numbers in the cells keep exact values.',
    evidence:
      'Wilkinson & Friendly (2009) trace the heat map to the long-standing idea of shading the cells of a data matrix so that patterns become visible.',
    sources: [{ citation: 'Wilkinson & Friendly (2009), “The History of the Cluster Heat Map”, The American Statistician', kind: 'Study', url: 'https://doi.org/10.1198/tas.2009.0033' }],
  },

  correlation: {
    title: 'Correlation matrix',
    reason:
      'Ten measures make 45 pairs. A colour-coded matrix shows all of them at once: red means two measures rise together, blue means they move in opposite directions, gray means no linear link. Click a cell to look at that pair as a scatter plot.',
    evidence:
      'Friendly (2002) introduced corrgrams, displays that show the sign and size of each correlation visually, to explore correlation matrices when there are many variables.',
    sources: [{ citation: 'Friendly (2002), “Corrgrams: Exploratory displays for correlation matrices”, The American Statistician', kind: 'Study', url: 'https://doi.org/10.1198/000313002533' }],
  },

  sparkline: {
    title: 'Sparkline',
    reason:
      'The small line under each figure shows the last 24 months, so you can tell whether the number is rising, falling or seasonal without opening a full chart. The dot marks the latest month.',
    evidence:
      'Edward Tufte describes sparklines as small, intense, simple, word-sized graphics that can sit beside numbers to give them context.',
    sources: [{ citation: 'Tufte, “Sparkline theory and practice”', kind: 'Article', url: 'https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/' }],
  },

  'map-markers': {
    title: 'Marker map',
    reason:
      'Each station is a real point on Earth, so its marker sits exactly where it measures. Marker size shows how many records it has and colour shows its value (the official AQI colours for AQI). Hover a marker, or use the list, for exact numbers.',
    evidence:
      'Axis Maps’ cartography guide notes that people systematically underestimate differences in symbol area, so exact values should also be available. Here they are in the tooltips and the list.',
    sources: [{ citation: 'Axis Maps, Cartography Guide: “Proportional symbols”', kind: 'Article', url: 'https://www.axismaps.com/guide/proportional-symbols' }, EPA],
  },

  'map-heat': {
    title: 'Heatmap layer',
    reason:
      'The heatmap blends nearby stations into a smooth colour surface, so regional clusters of high values stand out instead of individual dots. It is for the overall pattern, not for reading exact numbers.',
    evidence:
      'Esri’s documentation describes heat maps as using a colour gradient to show how a quantity is distributed geographically, built by adding up a smooth surface around each point (kernel density).',
    sources: [{ citation: 'Esri ArcGIS documentation, “How Kernel Density works”', kind: 'Reference', url: 'https://doc.esri.com/en/arcgis-pro/latest/tool-reference/spatial-analyst/how-kernel-density-works.html' }],
  },

  'map-choropleth': {
    title: 'Choropleth map',
    reason:
      'Each country is shaded by its average for the chosen measure, so whole regions can be compared at a glance. One light-to-dark blue ramp means darker is higher. Dots show the stations, and very small countries can be hard to see.',
    evidence:
      'Brewer & Pickle (2002) tested how readers use choropleth maps of U.S. mortality rates. Their study compares ways of grouping values into classes; this map uses a continuous colour ramp instead, so treat it as support for the map type, not for this exact colouring.',
    sources: [{ citation: 'Brewer & Pickle (2002), “Evaluation of methods for classifying epidemiological data on choropleth maps in series”, Annals of the AAG', kind: 'Study', url: 'https://doi.org/10.1111/1467-8306.00310' }],
  },
};
