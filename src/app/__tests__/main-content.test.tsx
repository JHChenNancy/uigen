import { test, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MainContent } from "../main-content";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// Mock the context providers to avoid complex setup
vi.mock("@/lib/contexts/file-system-context", () => ({
  FileSystemProvider: ({ children }: any) => <>{children}</>,
  useFileSystem: vi.fn(() => ({
    fileSystem: { getNode: vi.fn() },
    refreshTrigger: 0,
    selectedFile: null,
    setSelectedFile: vi.fn(),
    updateFile: vi.fn(),
  })),
}));

vi.mock("@/lib/contexts/chat-context", () => ({
  ChatProvider: ({ children }: any) => <>{children}</>,
  useChat: vi.fn(() => ({
    messages: [],
    input: "",
    handleInputChange: vi.fn(),
    handleSubmit: vi.fn(),
    status: "idle",
  })),
}));

// Mock heavy UI components
vi.mock("@/components/chat/ChatInterface", () => ({
  ChatInterface: () => <div data-testid="chat-interface">Chat</div>,
}));

vi.mock("@/components/preview/PreviewFrame", () => ({
  PreviewFrame: () => <div data-testid="preview-frame">Preview Content</div>,
}));

vi.mock("@/components/editor/FileTree", () => ({
  FileTree: () => <div data-testid="file-tree">File Tree</div>,
}));

vi.mock("@/components/editor/CodeEditor", () => ({
  CodeEditor: () => <div data-testid="code-editor">Code Editor</div>,
}));

vi.mock("@/components/HeaderActions", () => ({
  HeaderActions: () => <div data-testid="header-actions">Header Actions</div>,
}));

// Mock react-resizable-panels
vi.mock("@/components/ui/resizable", () => ({
  ResizablePanelGroup: ({ children, className }: any) => (
    <div className={className} data-testid="resizable-panel-group">
      {children}
    </div>
  ),
  ResizablePanel: ({ children }: any) => <div>{children}</div>,
  ResizableHandle: () => <div data-testid="resizable-handle" />,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

test("renders with Preview tab active by default", () => {
  render(<MainContent />);

  // Preview panel should be visible (no 'hidden' class), code panel hidden
  const previewFrame = screen.getByTestId("preview-frame");
  expect(previewFrame).toBeDefined();

  // The preview container should not have 'hidden' class
  const previewContainer = previewFrame.parentElement;
  expect(previewContainer?.className).not.toContain("hidden");

  // The code container should have 'hidden' class
  const codeEditor = screen.getByTestId("code-editor");
  const codeContainer = codeEditor.closest(".hidden");
  expect(codeContainer).not.toBeNull();
});

test("clicking Code tab shows code panel and hides preview panel", () => {
  render(<MainContent />);

  const codeTab = screen.getByRole("tab", { name: "Code" });
  fireEvent.click(codeTab);

  // Code panel should now be visible
  const codeEditor = screen.getByTestId("code-editor");
  const codeContainer = codeEditor.closest(".hidden");
  expect(codeContainer).toBeNull();

  // Preview panel should now be hidden
  const previewFrame = screen.getByTestId("preview-frame");
  const previewContainer = previewFrame.parentElement;
  expect(previewContainer?.className).toContain("hidden");
});

test("clicking Preview tab after Code tab shows preview and hides code", () => {
  render(<MainContent />);

  // Switch to Code
  fireEvent.click(screen.getByRole("tab", { name: "Code" }));

  // Switch back to Preview
  fireEvent.click(screen.getByRole("tab", { name: "Preview" }));

  // Preview panel should be visible again
  const previewFrame = screen.getByTestId("preview-frame");
  const previewContainer = previewFrame.parentElement;
  expect(previewContainer?.className).not.toContain("hidden");

  // Code panel should be hidden again
  const codeEditor = screen.getByTestId("code-editor");
  const codeContainer = codeEditor.closest(".hidden");
  expect(codeContainer).not.toBeNull();
});

test("both components are always mounted (never unmounted on toggle)", () => {
  render(<MainContent />);

  // Both should exist in the DOM at all times
  expect(screen.getByTestId("preview-frame")).toBeDefined();
  expect(screen.getByTestId("code-editor")).toBeDefined();
  expect(screen.getByTestId("file-tree")).toBeDefined();

  // Switch to Code — both still in DOM
  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  expect(screen.getByTestId("preview-frame")).toBeDefined();
  expect(screen.getByTestId("code-editor")).toBeDefined();

  // Switch back to Preview — both still in DOM
  fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
  expect(screen.getByTestId("preview-frame")).toBeDefined();
  expect(screen.getByTestId("code-editor")).toBeDefined();
});

test("toggle works multiple times in succession", () => {
  render(<MainContent />);

  const previewTab = screen.getByRole("tab", { name: "Preview" });
  const codeTab = screen.getByRole("tab", { name: "Code" });

  for (let i = 0; i < 3; i++) {
    fireEvent.click(codeTab);
    expect(screen.getByTestId("code-editor").closest(".hidden")).toBeNull();
    expect(screen.getByTestId("preview-frame").parentElement?.className).toContain("hidden");

    fireEvent.click(previewTab);
    expect(screen.getByTestId("preview-frame").parentElement?.className).not.toContain("hidden");
    expect(screen.getByTestId("code-editor").closest(".hidden")).not.toBeNull();
  }
});

test("Preview tab is marked active by default", () => {
  render(<MainContent />);

  const previewTab = screen.getByRole("tab", { name: "Preview" });
  const codeTab = screen.getByRole("tab", { name: "Code" });

  expect(previewTab.getAttribute("data-state")).toBe("active");
  expect(codeTab.getAttribute("data-state")).toBe("inactive");
});

test("Code tab is marked active after clicking it", () => {
  render(<MainContent />);

  const codeTab = screen.getByRole("tab", { name: "Code" });
  fireEvent.click(codeTab);

  expect(codeTab.getAttribute("data-state")).toBe("active");
  expect(screen.getByRole("tab", { name: "Preview" }).getAttribute("data-state")).toBe("inactive");
});
