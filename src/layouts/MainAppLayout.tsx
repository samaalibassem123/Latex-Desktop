import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { CodeContainer } from "@/features/latex-code-viewer";
import { Sidebar } from "@/features/sidebar";

export default function MainAppLayout() {
  return (
    <SidebarProvider>
      <Sidebar />
      <SidebarInset>
        <CodeContainer />
      </SidebarInset>
    </SidebarProvider>
  );
}
