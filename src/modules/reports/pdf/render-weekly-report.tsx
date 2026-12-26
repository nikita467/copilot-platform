import { Document, Page, renderToBuffer, Text, View } from "@react-pdf/renderer";

import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { WeeklyReport } from "@/modules/reports/types";

import { registerFonts } from "./fonts";
import { styles } from "./print-theme";
import { LoadSection, MetricsSection, RoomsSection, TasksSection } from "./sections";

const t = messages.Report;
const APP_NAME = messages.Metadata.title;

function WeeklyReportDocument({ report }: { report: WeeklyReport }) {
  const dates = {
    from: formatDueDate(report.period.from),
    to: formatDueDate(report.period.to),
  };
  const title = `${t.title}: ${fillTemplate(t.period, dates)}`;
  return (
    <Document title={title} author={APP_NAME} creator={APP_NAME} language="ru-RU">
      <Page size="A4" style={styles.page}>
        <View style={styles.body}>
          <View style={styles.header}>
            <Text style={styles.brand}>{APP_NAME}</Text>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.muted}>{fillTemplate(t.periodNote, dates)}</Text>
          </View>
          <TasksSection tasks={report.tasks} />
          <LoadSection load={report.load} />
          <MetricsSection trend={report.conversion} />
          <RoomsSection rooms={report.rooms} />
        </View>
        <View style={styles.footer} fixed>
          <Text>{title}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              fillTemplate(t.pdf.page, { page: pageNumber, total: totalPages })
            }
          />
        </View>
      </Page>
    </Document>
  );
}

/** Готовый файл PDF. Данные те же, что на странице отчёта. */
export async function renderWeeklyReport(report: WeeklyReport): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<WeeklyReportDocument report={report} />);
}
