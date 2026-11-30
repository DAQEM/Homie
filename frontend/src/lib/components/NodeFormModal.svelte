<script lang="ts">
    import {
        Activity,
        Calendar,
        Clock,
        CloudSun,
        ExternalLink,
        Folder,
        Globe,
        GripHorizontal,
        ListTodo,
        Loader2,
        Palette,
        Plus,
        Search,
        Sparkles,
        X,
    } from "@lucide/svelte";
    import {
        dashboard,
        DEFAULT_NODE_SIZES,
        MAX_ICON_BYTES,
        WIDGET_SIZE_PRESETS,
    } from "../state/dashboard.svelte";
    import { apiFetch } from "../state/session.svelte";
    import {
        getNodeBrandGradient,
        getNodeIconSrc,
        type DashboardNode,
        type NodeType,
        type WorldClockCity,
    } from "../types";
    import Button from "./ui/Button.svelte";
    import ClockTile from "./widgets/ClockTile.svelte";
    import TodoTile from "./widgets/TodoTile.svelte";
    import CalendarTile from "./widgets/CalendarTile.svelte";
    import SearchTile from "./widgets/SearchTile.svelte";
    import WeatherTile from "./widgets/WeatherTile.svelte";

    const ACTION_COLOR_SWATCHES = [
        { label: "Blue", hex: "#0A84FF" },
        { label: "Indigo", hex: "#5E5CE6" },
        { label: "Purple", hex: "#BF5AF2" },
        { label: "Pink", hex: "#FF375F" },
        { label: "Red", hex: "#FF453A" },
        { label: "Orange", hex: "#FF9F0A" },
        { label: "Yellow", hex: "#FFD60A" },
        { label: "Green", hex: "#30D158" },
        { label: "Teal", hex: "#64D2FF" },
        { label: "Slate", hex: "#475569" },
    ];

    let formError = $state<string | null>(null);
    let gallerySearch = $state("");
    let isFetchingMeta = $state(false);
    let lastAutoFetchedUrl = "";
    let userManuallyEditedTitle = $state(false);
    let metaDebounceTimer: ReturnType<typeof setTimeout> | null = null;
    let previewContainerEl: HTMLDivElement | undefined = $state();

    const DEFAULT_QUAD_CITIES: WorldClockCity[] = [
        { name: "Amsterdam", timezone: "Europe/Amsterdam", flag: "🇳🇱" },
        { name: "Cupertino", timezone: "America/Los_Angeles", flag: "🇺🇸" },
        { name: "New York", timezone: "America/New_York", flag: "🇺🇸" },
        { name: "Tokyo", timezone: "Asia/Tokyo", flag: "🇯🇵" },
    ];

    let isDockedOrChild = $derived(
        dashboard.nodeModal.parent_id !== null ||
            (dashboard.nodeModal.grid_x === -1 &&
                dashboard.nodeModal.grid_y === -1),
    );

    let isGalleryMode = $derived(
        dashboard.nodeModal.mode === "create" && !isDockedOrChild,
    );

    let isQuadClockSelected = $derived(
        dashboard.nodeModal.node_type === "clock" &&
            dashboard.nodeModal.width >= 4 &&
            dashboard.nodeModal.height >= 4,
    );

    let selectedTodoAccount = $derived(
        dashboard.vikunja.getAccountById(
            dashboard.nodeModal.settings.vikunjaIntegrationId,
        ),
    );
    let todoProjects = $derived(
        dashboard.vikunja.getWritableProjects(
            selectedTodoAccount?.integrationId,
        ),
    );
    let todoLabels = $derived(
        dashboard.vikunja.getLabels(selectedTodoAccount?.integrationId),
    );

    $effect(() => {
        if (
            isQuadClockSelected &&
            (!dashboard.nodeModal.settings.cities ||
                dashboard.nodeModal.settings.cities.length < 4)
        ) {
            dashboard.nodeModal.settings.cities =
                structuredClone(DEFAULT_QUAD_CITIES);
        }
    });

    $effect(() => {
        if (
            dashboard.nodeModal.open &&
            dashboard.nodeModal.node_type === "todo"
        ) {
            if (
                !dashboard.nodeModal.settings.vikunjaIntegrationId &&
                dashboard.vikunja.accounts.length > 0
            ) {
                dashboard.nodeModal.settings.vikunjaIntegrationId =
                    dashboard.vikunja.accounts[0].integrationId;
            }
            if (
                dashboard.nodeModal.settings.vikunjaFilter === "project" &&
                todoProjects.length > 0 &&
                (!dashboard.nodeModal.settings.vikunjaProjectId ||
                    !todoProjects.some(
                        (p) =>
                            p.id ===
                            dashboard.nodeModal.settings.vikunjaProjectId,
                    ))
            ) {
                dashboard.nodeModal.settings.vikunjaProjectId =
                    todoProjects[0].id;
            }
            if (
                dashboard.nodeModal.settings.vikunjaFilter === "label" &&
                todoLabels.length > 0 &&
                (!dashboard.nodeModal.settings.vikunjaLabelId ||
                    !todoLabels.some(
                        (l) =>
                            l.id ===
                            dashboard.nodeModal.settings.vikunjaLabelId,
                    ))
            ) {
                dashboard.nodeModal.settings.vikunjaLabelId = todoLabels[0].id;
            }
        }
    });

    let sizePresets = $derived(
        WIDGET_SIZE_PRESETS[dashboard.nodeModal.node_type] ?? [],
    );

    const galleryItems: {
        type: NodeType;
        label: string;
        subtitle: string;
        description: string;
        accent: string;
    }[] = [
        {
            type: "clock",
            label: "World Clock",
            subtitle: "Day & night analog dial",
            description:
                "Track local time in a single city or a 4-city world grid with adaptive day/night dials.",
            accent: "bg-[#FF9F0A]",
        },
        {
            type: "weather",
            label: "Weather",
            subtitle: "Live Open-Meteo forecast",
            description:
                "Ambient sky conditions, hourly trend, and 5-day forecast for any city with zero API keys.",
            accent: "bg-[#64D2FF]",
        },
        {
            type: "todo",
            label: "Vikunja Tasks",
            subtitle: "Live projects, priorities & due dates",
            description:
                "Real-time two-way Vikunja integration with per-widget account, project, or label scopes.",
            accent: "bg-[#0A84FF]",
        },
        {
            type: "calendar",
            label: "Calendar",
            subtitle: "Google, Apple & .ics feeds",
            description:
                "Sync Google Calendar, Apple iCloud (webcal://), or Outlook .ics feeds alongside local events.",
            accent: "bg-[#FF453A]",
        },
        {
            type: "search",
            label: "Web Search",
            subtitle: "Quick launch & Spotlight",
            description:
                "Search your favorite web engine or trigger Spotlight directly from the Home Screen.",
            accent: "bg-[#30D158]",
        },
        {
            type: "action",
            label: "App Shortcut",
            subtitle: "Website icon & health monitor",
            description:
                "Pin any web app or homelab service with automatic icon discovery and optional uptime badge.",
            accent: "bg-[#0A84FF]",
        },
        {
            type: "container",
            label: "App Folder",
            subtitle: "Group shortcuts together",
            description:
                "Organize related web apps into a morphing iPadOS folder or expanded grid.",
            accent: "bg-[#5E5CE6]",
        },
    ];

    let filteredGalleryItems = $derived.by(() => {
        const q = gallerySearch.trim().toLowerCase();
        return galleryItems.filter((item) => {
            if (
                isDockedOrChild &&
                item.type !== "action" &&
                item.type !== "container"
            ) {
                return false;
            }
            if (!q) return true;
            return (
                item.label.toLowerCase().includes(q) ||
                item.subtitle.toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q)
            );
        });
    });

    let activeGalleryMeta = $derived(
        galleryItems.find((i) => i.type === dashboard.nodeModal.node_type) ??
            galleryItems[0],
    );

    let previewNode = $derived.by<DashboardNode>(() => {
        const defaultTitleMap: Record<NodeType, string> = {
            action: "GitHub",
            container: "Folder",
            clock: "Amsterdam",
            weather: "Amsterdam",
            search: "Search",
            todo: "Vikunja",
            calendar: "Schedule",
        };
        const t = dashboard.nodeModal.node_type;
        const nowIso = new Date().toISOString();
        return {
            id: "gallery-preview-node",
            workspace_id: dashboard.activeWorkspace?.id ?? "",
            parent_id: null,
            sort_order: 1,
            grid_x: 1,
            grid_y: 1,
            title: dashboard.nodeModal.title.trim() || defaultTitleMap[t],
            icon: dashboard.nodeModal.icon,
            node_type: t,
            url:
                t === "action"
                    ? dashboard.nodeModal.url.trim() || "https://github.com"
                    : null,
            width: dashboard.nodeModal.width || DEFAULT_NODE_SIZES[t].w,
            height: dashboard.nodeModal.height || DEFAULT_NODE_SIZES[t].h,
            settings: {
                color: dashboard.nodeModal.settings.color || undefined,
                location: dashboard.nodeModal.settings.location || "Amsterdam",
                tempUnit: dashboard.nodeModal.settings.tempUnit || "C",
                timezone:
                    dashboard.nodeModal.settings.timezone || "Europe/Amsterdam",
                flag: dashboard.nodeModal.settings.flag || "🇳🇱",
                sweepSeconds:
                    dashboard.nodeModal.settings.sweepSeconds !== false,
                cities: dashboard.nodeModal.settings.cities,
                placeholder:
                    dashboard.nodeModal.settings.placeholder ||
                    "Search Web or Spotlight (⌘K)...",
                engineUrl:
                    dashboard.nodeModal.settings.engineUrl ||
                    "https://www.google.com/search?q=",
                vikunjaIntegrationId:
                    dashboard.nodeModal.settings.vikunjaIntegrationId,
                vikunjaFilter:
                    dashboard.nodeModal.settings.vikunjaFilter || "all",
                vikunjaProjectId: dashboard.nodeModal.settings.vikunjaProjectId,
                vikunjaLabelId: dashboard.nodeModal.settings.vikunjaLabelId,
                vikunjaDefaultProjectId:
                    dashboard.nodeModal.settings.vikunjaDefaultProjectId,
                events: dashboard.nodeModal.settings.events?.length
                    ? dashboard.nodeModal.settings.events
                    : [
                          {
                              id: "e1",
                              title: "Design Critique",
                              time: "10:30 - 11:15",
                              color: "#0A84FF",
                          },
                          {
                              id: "e2",
                              title: "Architecture Sync",
                              time: "14:00 - 15:00",
                              color: "#30D158",
                          },
                      ],
            },
            created_at: nowIso,
            updated_at: nowIso,
        };
    });

    let previewPixelSize = $derived.by(() => {
        const w = previewNode.width || 2;
        const h = previewNode.height || 2;
        if (w >= 4 && h >= 4) {
            return "width: 340px; height: 220px;";
        }
        const pxW = w === 1 ? 84 : Math.min(w * 86 + (w - 1) * 12, 420);
        const pxH = h === 1 ? 66 : Math.min(h * 92 + (h - 1) * 12, 220);
        return `width: ${pxW}px; height: ${pxH}px;`;
    });

    $effect(() => {
        if (dashboard.nodeModal.open) {
            formError = null;
            userManuallyEditedTitle = dashboard.nodeModal.mode === "edit";
            lastAutoFetchedUrl = "";
        }
    });

    function selectNodeType(t: NodeType) {
        dashboard.nodeModal.node_type = t;
        const size = DEFAULT_NODE_SIZES[t];
        dashboard.nodeModal.width = size.w;
        dashboard.nodeModal.height = size.h;
        formError = null;
    }

    function selectSizePreset(w: number, h: number) {
        dashboard.nodeModal.width = w;
        dashboard.nodeModal.height = h;
    }

    function handleUrlInput() {
        if (dashboard.nodeModal.node_type !== "action") return;
        const raw = dashboard.nodeModal.url.trim();
        if (metaDebounceTimer) clearTimeout(metaDebounceTimer);

        if (!raw || raw === "https://" || raw === "http://") return;

        let parsed: URL;
        try {
            parsed = new URL(
                raw.startsWith("http://") || raw.startsWith("https://")
                    ? raw
                    : `https://${raw}`,
            );
        } catch {
            return;
        }

        if (!parsed.hostname.includes(".") && parsed.hostname !== "localhost") {
            return;
        }

        const targetHref = parsed.toString();
        if (targetHref === lastAutoFetchedUrl) return;

        metaDebounceTimer = setTimeout(async () => {
            isFetchingMeta = true;
            try {
                const res = await apiFetch(
                    `/api/v1/meta?url=${encodeURIComponent(targetHref)}`,
                );
                if (res.ok) {
                    const data = (await res.json()) as {
                        title?: string;
                        canonical_url?: string;
                    };
                    lastAutoFetchedUrl = targetHref;
                    if (
                        data.title &&
                        (!userManuallyEditedTitle ||
                            !dashboard.nodeModal.title.trim())
                    ) {
                        dashboard.nodeModal.title = data.title;
                    }
                }
            } catch {
                // Ignore network errors on metadata preview
            } finally {
                isFetchingMeta = false;
            }
        }, 280);
    }

    function handleFileChange(e: Event) {
        formError = null;
        const input = e.currentTarget as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;

        if (file.size > MAX_ICON_BYTES) {
            formError = "File is too large. Maximum size is 100 KB.";
            input.value = "";
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                dashboard.nodeModal.icon = reader.result;
            }
        };
        reader.readAsDataURL(file);
    }

    function handleStagePreviewPointerDown(e: PointerEvent) {
        if (
            e.button !== 0 ||
            !isGalleryMode ||
            dashboard.nodeModal.node_type === "action"
        ) {
            return;
        }
        const startX = e.clientX;
        const startY = e.clientY;
        const rect = previewContainerEl?.getBoundingClientRect();

        const onMove = (moveEvent: PointerEvent) => {
            const dist = Math.hypot(
                moveEvent.clientX - startX,
                moveEvent.clientY - startY,
            );
            if (dist > 14) {
                cleanup();
                const bounds = rect
                    ? {
                          left: rect.left,
                          top: rect.top,
                          width: rect.width,
                          height: rect.height,
                      }
                    : {
                          left: startX - 90,
                          top: startY - 90,
                          width: 180,
                          height: 180,
                      };
                void dashboard.startGalleryWidgetDrag(
                    moveEvent.clientX,
                    moveEvent.clientY,
                    bounds,
                );
            }
        };

        const cleanup = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", cleanup);
            window.removeEventListener("pointercancel", cleanup);
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", cleanup);
        window.addEventListener("pointercancel", cleanup);
    }

    async function handleSubmit(e: SubmitEvent) {
        e.preventDefault();
        formError = await dashboard.saveNodeModal();
    }

    function handleClose() {
        formError = null;
        dashboard.closeNodeModal();
    }
</script>

{#snippet actionColorPicker()}
    {@const activeColor = dashboard.nodeModal.settings.color?.trim() || ""}
    <div class="ios-nested-surface px-3 py-2 rounded-xl space-y-2">
        <div class="flex items-center justify-between">
            <span
                class="text-[11px] font-medium text-white/75 flex items-center gap-1.5"
            >
                <Palette class="size-3.5 text-secondary" />
                <span>Squircle Color</span>
            </span>
            <button
                type="button"
                onclick={() => (dashboard.nodeModal.settings.color = "")}
                class="px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer {activeColor ===
                ''
                    ? 'bg-white text-black'
                    : 'bg-white/10 text-white/65 hover:text-white'}"
            >
                Auto
            </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
            {#each ACTION_COLOR_SWATCHES as swatch (swatch.hex)}
                {@const isSelected =
                    activeColor.toLowerCase() === swatch.hex.toLowerCase()}
                <button
                    type="button"
                    onclick={() =>
                        (dashboard.nodeModal.settings.color = swatch.hex)}
                    title={swatch.label}
                    style="background: {swatch.hex};"
                    class="size-5.5 rounded-full border border-white/25 transition-transform cursor-pointer {isSelected
                        ? 'scale-115 ring-2 ring-white ring-offset-1 ring-offset-[#181922]'
                        : 'opacity-80 hover:opacity-100 hover:scale-105'}"
                ></button>
            {/each}

            <label
                title="Custom Color"
                class="relative size-5.5 rounded-full border border-white/30 overflow-hidden cursor-pointer hover:scale-105 transition-transform {activeColor &&
                !ACTION_COLOR_SWATCHES.some(
                    (s) => s.hex.toLowerCase() === activeColor.toLowerCase(),
                )
                    ? 'ring-2 ring-white ring-offset-1 ring-offset-[#181922]'
                    : ''}"
                style="background: {activeColor ||
                    'conic-gradient(from 0deg, #ff453a, #ff9f0a, #ffd60a, #30d158, #64d2ff, #0a84ff, #bf5af2, #ff375f, #ff453a)'};"
            >
                <input
                    type="color"
                    value={activeColor || "#0A84FF"}
                    oninput={(e) =>
                        (dashboard.nodeModal.settings.color =
                            e.currentTarget.value)}
                    class="sr-only"
                />
            </label>
        </div>
    </div>
{/snippet}

{#snippet actionOpenInNewTabToggle()}
    <div
        class="ios-nested-surface px-3 py-2 rounded-xl flex items-center justify-between gap-3"
    >
        <label
            class="flex items-center gap-2 text-xs text-white/85 cursor-pointer"
        >
            <input
                type="checkbox"
                bind:checked={dashboard.nodeModal.settings.openInNewTab}
                class="accent-primary rounded"
            />
            <ExternalLink class="size-3.5 text-primary" />
            <span>Open in New Tab</span>
        </label>
    </div>
{/snippet}

{#if dashboard.nodeModal.open}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        onclick={(e) => e.target === e.currentTarget && handleClose()}
        class="fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-4 select-none"
    >
        {#if isGalleryMode}
            <form
                onsubmit={handleSubmit}
                class="w-full max-w-[800px] h-[590px] max-h-[92vh] ios-modal-surface rounded-[32px] text-card-foreground flex overflow-hidden shadow-2xl ios-context-menu"
            >
                <aside
                    class="w-[236px] shrink-0 border-r border-white/10 bg-black/20 p-3.5 flex flex-col gap-3"
                >
                    <div
                        class="ios-input px-3 py-1.5 flex items-center gap-2 rounded-full"
                    >
                        <Search class="size-3.5 text-white/45 shrink-0" />
                        <input
                            type="text"
                            bind:value={gallerySearch}
                            placeholder="Search Widgets"
                            class="w-full bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
                        />
                    </div>

                    <div class="flex-1 overflow-y-auto space-y-1 pr-0.5">
                        {#each filteredGalleryItems as item (item.type)}
                            {@const isSelected =
                                dashboard.nodeModal.node_type === item.type}
                            <button
                                type="button"
                                onclick={() => selectNodeType(item.type)}
                                class="w-full p-2 rounded-[16px] text-left transition-all flex items-center gap-2.5 cursor-pointer {isSelected
                                    ? 'bg-primary text-white shadow-sm'
                                    : 'text-white/80 hover:bg-white/8'}"
                            >
                                <div
                                    class="size-7 rounded-[9px] {isSelected
                                        ? 'bg-white/20'
                                        : item.accent} text-white flex items-center justify-center shrink-0 shadow-xs"
                                >
                                    {#if item.type === "action"}
                                        <Globe class="size-3.5" />
                                    {:else if item.type === "container"}
                                        <Folder class="size-3.5" />
                                    {:else if item.type === "clock"}
                                        <Clock class="size-3.5" />
                                    {:else if item.type === "weather"}
                                        <CloudSun class="size-3.5" />
                                    {:else if item.type === "todo"}
                                        <ListTodo class="size-3.5" />
                                    {:else if item.type === "calendar"}
                                        <Calendar class="size-3.5" />
                                    {:else if item.type === "search"}
                                        <Search class="size-3.5" />
                                    {/if}
                                </div>
                                <div class="min-w-0">
                                    <div class="text-xs font-semibold truncate">
                                        {item.label}
                                    </div>
                                    <div
                                        class="text-[10px] truncate {isSelected
                                            ? 'text-white/80'
                                            : 'text-white/45'}"
                                    >
                                        {item.subtitle}
                                    </div>
                                </div>
                            </button>
                        {/each}
                    </div>
                </aside>

                <div
                    class="flex-1 flex flex-col justify-between p-5 min-w-0 overflow-y-auto"
                >
                    <div
                        class="flex items-start justify-between gap-3 shrink-0"
                    >
                        <div>
                            <h3
                                class="text-base font-semibold text-white ios-tight-tracking"
                            >
                                {activeGalleryMeta.label}
                            </h3>
                            <p class="text-xs text-white/55 leading-relaxed">
                                {activeGalleryMeta.description}
                            </p>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            onclick={handleClose}
                        >
                            <X class="size-4" />
                        </Button>
                    </div>

                    {#if dashboard.nodeModal.node_type === "action"}
                        {@const previewIconSrc = getNodeIconSrc(previewNode)}
                        {@const previewGrad = getNodeBrandGradient(previewNode)}
                        {@const hasUpload = Boolean(
                            dashboard.nodeModal.icon &&
                            dashboard.nodeModal.icon.startsWith("data:"),
                        )}
                        {@const hasCustomColor = Boolean(
                            dashboard.nodeModal.settings.color?.trim(),
                        )}
                        <div class="my-auto space-y-3 py-2">
                            <div
                                class="ios-gallery-stage rounded-[24px] py-3.5 px-4 flex flex-col items-center justify-center gap-2"
                            >
                                <div
                                    style={!hasUpload || hasCustomColor
                                        ? `background: ${previewGrad};`
                                        : ""}
                                    class="relative size-[68px] rounded-[18px] ios-icon-surface flex items-center justify-center overflow-hidden shadow-xl"
                                >
                                    <div
                                        aria-hidden="true"
                                        class="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent"
                                    ></div>
                                    {#if hasUpload && previewIconSrc}
                                        <img
                                            src={previewIconSrc}
                                            alt="Preview"
                                            class="w-full h-full object-cover"
                                        />
                                    {:else if previewIconSrc}
                                        <img
                                            src={previewIconSrc}
                                            alt="Preview"
                                            class="w-10 h-10 object-contain drop-shadow-md"
                                        />
                                    {:else}
                                        <span
                                            class="text-xl font-bold text-white uppercase"
                                        >
                                            {previewNode.title.slice(0, 2)}
                                        </span>
                                    {/if}
                                </div>
                                <div
                                    class="flex items-center gap-1.5 text-xs font-medium text-white/90 ios-label-shadow"
                                >
                                    <span>{previewNode.title}</span>
                                    {#if isFetchingMeta}
                                        <Loader2
                                            class="size-3 text-primary animate-spin"
                                        />
                                    {/if}
                                </div>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label class="block space-y-1">
                                    <span
                                        class="text-[11px] font-medium text-white/70 flex items-center justify-between"
                                    >
                                        <span>Website URL</span>
                                        <span
                                            class="text-[10px] text-primary flex items-center gap-0.5"
                                        >
                                            <Sparkles class="size-2.5" />
                                            Auto-fills title
                                        </span>
                                    </span>
                                    <input
                                        type="url"
                                        required
                                        bind:value={dashboard.nodeModal.url}
                                        oninput={handleUrlInput}
                                        placeholder="https://github.com"
                                        class="w-full ios-input px-3 py-2 text-xs text-white placeholder:text-white/35"
                                    />
                                </label>

                                <label class="block space-y-1">
                                    <span
                                        class="text-[11px] font-medium text-white/70 block"
                                    >
                                        Shortcut Title
                                    </span>
                                    <input
                                        type="text"
                                        required
                                        bind:value={dashboard.nodeModal.title}
                                        oninput={() =>
                                            (userManuallyEditedTitle = true)}
                                        placeholder="Auto-detected from URL"
                                        class="w-full ios-input px-3 py-2 text-xs text-white placeholder:text-white/35"
                                    />
                                </label>
                            </div>

                            {@render actionColorPicker()}

                            {@render actionOpenInNewTabToggle()}

                            <div
                                class="ios-nested-surface px-3 py-2 rounded-xl flex flex-wrap items-center justify-between gap-3"
                            >
                                <label
                                    class="flex items-center gap-2 text-xs text-white/85 cursor-pointer"
                                >
                                    <input
                                        type="checkbox"
                                        bind:checked={
                                            dashboard.nodeModal.settings
                                                .healthCheck
                                        }
                                        class="accent-[#30D158] rounded"
                                    />
                                    <Activity class="size-3.5 text-[#30D158]" />
                                    <span>Monitor Live Service Status</span>
                                </label>

                                {#if dashboard.nodeModal.settings.healthCheck}
                                    <label
                                        class="flex items-center gap-1.5 text-[11px] text-white/60 cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            bind:checked={
                                                dashboard.nodeModal.settings
                                                    .healthIgnoreTLS
                                            }
                                            class="accent-primary rounded"
                                        />
                                        <span>Ignore Self-Signed TLS</span>
                                    </label>
                                {/if}
                            </div>

                            <div
                                class="flex items-center justify-between gap-3"
                            >
                                <label
                                    class="text-[11px] text-white/65 hover:text-white cursor-pointer flex items-center gap-2"
                                >
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onchange={handleFileChange}
                                        class="hidden"
                                    />
                                    <span
                                        class="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/16 text-white text-[11px] font-medium transition-colors"
                                    >
                                        Upload Custom Artwork (optional)
                                    </span>
                                </label>
                                {#if dashboard.nodeModal.icon}
                                    <button
                                        type="button"
                                        onclick={() =>
                                            (dashboard.nodeModal.icon = null)}
                                        class="text-[11px] text-white/55 hover:text-white underline cursor-pointer"
                                    >
                                        Reset to Favicon
                                    </button>
                                {/if}
                            </div>
                        </div>
                    {:else}
                        <div class="my-auto space-y-2.5">
                            <div
                                onpointerdown={handleStagePreviewPointerDown}
                                title="Drag directly onto your Home Screen or click Add Widget"
                                class="relative ios-gallery-stage rounded-[24px] h-[235px] flex flex-col items-center justify-center p-3 overflow-hidden cursor-grab active:cursor-grabbing group/stage"
                            >
                                <div
                                    bind:this={previewContainerEl}
                                    style={previewPixelSize}
                                    class="pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/stage:scale-[1.02] shadow-2xl"
                                >
                                    {#if previewNode.node_type === "clock"}
                                        <ClockTile node={previewNode} />
                                    {:else if previewNode.node_type === "weather"}
                                        <WeatherTile node={previewNode} />
                                    {:else if previewNode.node_type === "todo"}
                                        <TodoTile node={previewNode} />
                                    {:else if previewNode.node_type === "calendar"}
                                        <CalendarTile node={previewNode} />
                                    {:else if previewNode.node_type === "search"}
                                        <SearchTile node={previewNode} />
                                    {:else if previewNode.node_type === "container"}
                                        <div
                                            class="w-full h-full ios-widget-surface p-3 flex items-center justify-center text-xs text-white/60"
                                        >
                                            {previewNode.title} ({previewNode.width}×{previewNode.height})
                                        </div>
                                    {/if}
                                </div>

                                <span
                                    class="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 text-[10px] font-medium text-white/45 group-hover/stage:text-white/75 transition-colors"
                                >
                                    <GripHorizontal class="size-3" />
                                    Drag widget onto Home Screen or click Add below
                                </span>
                            </div>

                            {#if isQuadClockSelected && dashboard.nodeModal.settings.cities}
                                <div class="grid grid-cols-2 gap-2">
                                    {#each dashboard.nodeModal.settings.cities.slice(0, 4) as city, idx (idx)}
                                        <div
                                            class="ios-nested-surface p-2 rounded-xl grid grid-cols-12 gap-1.5 items-center"
                                        >
                                            <input
                                                type="text"
                                                bind:value={city.flag}
                                                placeholder="🌍"
                                                class="col-span-2 ios-input px-1 py-1 text-[11px] text-center"
                                            />
                                            <input
                                                type="text"
                                                bind:value={city.name}
                                                placeholder="City"
                                                class="col-span-4 ios-input px-2 py-1 text-[11px] text-white"
                                            />
                                            <input
                                                type="text"
                                                list="iana-timezones-list"
                                                bind:value={city.timezone}
                                                placeholder="Europe/Amsterdam"
                                                class="col-span-6 ios-input px-2 py-1 text-[10px] text-white/85 font-mono"
                                            />
                                        </div>
                                    {/each}
                                </div>
                            {:else}
                                <div class="grid grid-cols-3 gap-2.5">
                                    <label class="block space-y-1">
                                        <span
                                            class="text-[10px] font-medium text-white/60 block"
                                        >
                                            Title
                                        </span>
                                        <input
                                            type="text"
                                            bind:value={
                                                dashboard.nodeModal.title
                                            }
                                            placeholder={previewNode.title}
                                            class="w-full ios-input px-2.5 py-1.5 text-xs text-white placeholder:text-white/35"
                                        />
                                    </label>

                                    {#if dashboard.nodeModal.node_type === "weather"}
                                        <label class="block space-y-1">
                                            <span
                                                class="text-[10px] font-medium text-white/60 block"
                                            >
                                                City / Location
                                            </span>
                                            <input
                                                type="text"
                                                bind:value={
                                                    dashboard.nodeModal.settings
                                                        .location
                                                }
                                                placeholder="Amsterdam"
                                                class="w-full ios-input px-2.5 py-1.5 text-xs text-white"
                                            />
                                        </label>
                                        <label class="block space-y-1">
                                            <span
                                                class="text-[10px] font-medium text-white/60 block"
                                            >
                                                Unit
                                            </span>
                                            <select
                                                bind:value={
                                                    dashboard.nodeModal.settings
                                                        .tempUnit
                                                }
                                                class="w-full ios-input px-2.5 py-1.5 text-xs text-white"
                                            >
                                                <option
                                                    value="C"
                                                    class="bg-[#181920]"
                                                >
                                                    Celsius (°C)
                                                </option>
                                                <option
                                                    value="F"
                                                    class="bg-[#181920]"
                                                >
                                                    Fahrenheit (°F)
                                                </option>
                                            </select>
                                        </label>
                                    {:else if dashboard.nodeModal.node_type === "todo"}
                                        {#if dashboard.vikunja.accounts.length > 1}
                                            <label class="block space-y-1">
                                                <span
                                                    class="text-[10px] font-medium text-white/60 block"
                                                >
                                                    Account
                                                </span>
                                                <select
                                                    bind:value={
                                                        dashboard.nodeModal
                                                            .settings
                                                            .vikunjaIntegrationId
                                                    }
                                                    class="w-full ios-input px-2.5 py-1.5 text-xs text-white"
                                                >
                                                    {#each dashboard.vikunja.accounts as acct (acct.integrationId)}
                                                        <option
                                                            value={acct.integrationId}
                                                            class="bg-[#181920]"
                                                        >
                                                            {acct.label ||
                                                                `@${acct.username}`}
                                                        </option>
                                                    {/each}
                                                </select>
                                            </label>
                                        {/if}

                                        <label class="block space-y-1">
                                            <span
                                                class="text-[10px] font-medium text-white/60 block"
                                            >
                                                Vikunja Scope
                                            </span>
                                            <select
                                                bind:value={
                                                    dashboard.nodeModal.settings
                                                        .vikunjaFilter
                                                }
                                                class="w-full ios-input px-2.5 py-1.5 text-xs text-white"
                                            >
                                                <option
                                                    value="all"
                                                    class="bg-[#181920]"
                                                >
                                                    All Open
                                                </option>
                                                <option
                                                    value="today"
                                                    class="bg-[#181920]"
                                                >
                                                    Today & Overdue
                                                </option>
                                                <option
                                                    value="upcoming"
                                                    class="bg-[#181920]"
                                                >
                                                    Next 7 Days
                                                </option>
                                                <option
                                                    value="favorites"
                                                    class="bg-[#181920]"
                                                >
                                                    Starred
                                                </option>
                                                <option
                                                    value="high_priority"
                                                    class="bg-[#181920]"
                                                >
                                                    High Priority
                                                </option>
                                                <option
                                                    value="project"
                                                    class="bg-[#181920]"
                                                >
                                                    Project
                                                </option>
                                                <option
                                                    value="label"
                                                    class="bg-[#181920]"
                                                >
                                                    Label
                                                </option>
                                            </select>
                                        </label>

                                        {#if dashboard.nodeModal.settings.vikunjaFilter === "project" && todoProjects.length > 0}
                                            <label class="block space-y-1">
                                                <span
                                                    class="text-[10px] font-medium text-white/60 block"
                                                >
                                                    Target Project
                                                </span>
                                                <select
                                                    bind:value={
                                                        dashboard.nodeModal
                                                            .settings
                                                            .vikunjaProjectId
                                                    }
                                                    class="w-full ios-input px-2.5 py-1.5 text-xs text-white"
                                                >
                                                    {#each todoProjects as proj (proj.id)}
                                                        <option
                                                            value={proj.id}
                                                            class="bg-[#181920]"
                                                        >
                                                            {proj.title}
                                                        </option>
                                                    {/each}
                                                </select>
                                            </label>
                                        {:else if dashboard.nodeModal.settings.vikunjaFilter === "label" && todoLabels.length > 0}
                                            <label class="block space-y-1">
                                                <span
                                                    class="text-[10px] font-medium text-white/60 block"
                                                >
                                                    Target Label
                                                </span>
                                                <select
                                                    bind:value={
                                                        dashboard.nodeModal
                                                            .settings
                                                            .vikunjaLabelId
                                                    }
                                                    class="w-full ios-input px-2.5 py-1.5 text-xs text-white"
                                                >
                                                    {#each todoLabels as lbl (lbl.id)}
                                                        <option
                                                            value={lbl.id}
                                                            class="bg-[#181920]"
                                                        >
                                                            {lbl.title}
                                                        </option>
                                                    {/each}
                                                </select>
                                            </label>
                                        {/if}
                                    {:else if dashboard.nodeModal.node_type === "clock"}
                                        <label class="block space-y-1">
                                            <span
                                                class="text-[10px] font-medium text-white/60 block"
                                            >
                                                IANA Timezone
                                            </span>
                                            <input
                                                type="text"
                                                list="iana-timezones-list"
                                                bind:value={
                                                    dashboard.nodeModal.settings
                                                        .timezone
                                                }
                                                placeholder="Europe/Amsterdam"
                                                class="w-full ios-input px-2.5 py-1.5 text-xs text-white"
                                            />
                                        </label>
                                        <label class="block space-y-1">
                                            <span
                                                class="text-[10px] font-medium text-white/60 block"
                                            >
                                                Flag
                                            </span>
                                            <input
                                                type="text"
                                                bind:value={
                                                    dashboard.nodeModal.settings
                                                        .flag
                                                }
                                                placeholder="🇳🇱"
                                                class="w-full ios-input px-2.5 py-1.5 text-xs text-white text-center"
                                            />
                                        </label>
                                    {:else if dashboard.nodeModal.node_type === "calendar"}
                                        <label
                                            class="col-span-2 block space-y-1"
                                        >
                                            <span
                                                class="text-[10px] font-medium text-white/60 flex items-center justify-between"
                                            >
                                                <span>
                                                    iCal / .ics Feed URL
                                                    (Google, Apple, Outlook)
                                                </span>
                                                <span
                                                    class="text-[9.5px] text-primary"
                                                >
                                                    Optional
                                                </span>
                                            </span>
                                            <input
                                                type="text"
                                                bind:value={
                                                    dashboard.nodeModal.settings
                                                        .icalUrl
                                                }
                                                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics or webcal://..."
                                                class="w-full ios-input px-2.5 py-1.5 text-xs text-white placeholder:text-white/35 font-mono"
                                            />
                                        </label>
                                    {:else if dashboard.nodeModal.node_type === "search"}
                                        <label
                                            class="col-span-2 block space-y-1"
                                        >
                                            <span
                                                class="text-[10px] font-medium text-white/60 block"
                                            >
                                                Search Engine URL
                                            </span>
                                            <input
                                                type="url"
                                                bind:value={
                                                    dashboard.nodeModal.settings
                                                        .engineUrl
                                                }
                                                placeholder="https://www.google.com/search?q="
                                                class="w-full ios-input px-2.5 py-1.5 text-xs text-white"
                                            />
                                        </label>
                                    {/if}
                                </div>
                            {/if}
                        </div>
                    {/if}

                    {#if formError}
                        <p
                            class="text-xs bg-destructive/15 border border-destructive/40 text-destructive rounded-xl p-2"
                        >
                            {formError}
                        </p>
                    {/if}

                    <div
                        class="flex items-center justify-between gap-3 pt-3 border-t border-white/10 shrink-0"
                    >
                        {#if sizePresets.length > 1}
                            <div
                                class="flex items-center gap-1 p-1 rounded-full bg-black/35 border border-white/8"
                            >
                                {#each sizePresets as preset (`${preset.w}x${preset.h}`)}
                                    {@const isSelected =
                                        dashboard.nodeModal.width ===
                                            preset.w &&
                                        dashboard.nodeModal.height === preset.h}
                                    <button
                                        type="button"
                                        onclick={() =>
                                            selectSizePreset(
                                                preset.w,
                                                preset.h,
                                            )}
                                        class="px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer {isSelected
                                            ? 'bg-white text-black shadow-xs'
                                            : 'text-white/65 hover:text-white'}"
                                    >
                                        {preset.label}
                                        <span
                                            class="text-[10px] opacity-60 ml-0.5 ios-tabular-nums"
                                        >
                                            {preset.w}×{preset.h}
                                        </span>
                                    </button>
                                {/each}
                            </div>
                        {:else}
                            <div class="text-[11px] text-white/45">
                                1×1 Home Screen Squircle
                            </div>
                        {/if}

                        <Button type="submit" variant="default" size="md">
                            <Plus class="size-3.5 stroke-[2.5]" />
                            <span>
                                {dashboard.nodeModal.node_type === "action"
                                    ? "Add Shortcut"
                                    : "Add Widget"}
                            </span>
                        </Button>
                    </div>
                </div>
            </form>
        {:else}
            <form
                onsubmit={handleSubmit}
                class="max-w-md w-full ios-modal-surface rounded-[30px] text-card-foreground p-6 space-y-4 ios-context-menu max-h-[90vh] overflow-y-auto"
            >
                <div
                    class="flex items-center justify-between border-b border-white/10 pb-3.5"
                >
                    <div>
                        <h3 class="text-base font-semibold ios-tight-tracking">
                            {dashboard.nodeModal.mode === "create"
                                ? "Add Shortcut"
                                : dashboard.nodeModal.node_type === "container"
                                  ? "Edit Folder"
                                  : "Edit Shortcut"}
                        </h3>
                        <p class="text-[11px] text-white/50">
                            {dashboard.nodeModal.node_type === "container"
                                ? "Update folder title"
                                : "Customize title, squircle color, icon, and health monitor"}
                        </p>
                    </div>
                    <Button variant="ghost" size="icon" onclick={handleClose}>
                        <X class="size-4" />
                    </Button>
                </div>

                {#if dashboard.nodeModal.node_type === "action"}
                    {@const previewIconSrc = getNodeIconSrc(previewNode)}
                    {@const previewGrad = getNodeBrandGradient(previewNode)}
                    {@const hasUpload = Boolean(
                        dashboard.nodeModal.icon &&
                        dashboard.nodeModal.icon.startsWith("data:"),
                    )}
                    {@const hasCustomColor = Boolean(
                        dashboard.nodeModal.settings.color?.trim(),
                    )}
                    <div
                        class="flex items-center gap-3.5 ios-nested-surface p-3 rounded-2xl"
                    >
                        <div
                            style={!hasUpload || hasCustomColor
                                ? `background: ${previewGrad};`
                                : ""}
                            class="relative size-12 rounded-[14px] ios-icon-surface flex items-center justify-center overflow-hidden shrink-0 shadow-md"
                        >
                            {#if hasUpload && previewIconSrc}
                                <img
                                    src={previewIconSrc}
                                    alt="Preview"
                                    class="w-full h-full object-cover"
                                />
                            {:else if previewIconSrc}
                                <img
                                    src={previewIconSrc}
                                    alt="Preview"
                                    class="w-7 h-7 object-contain drop-shadow"
                                />
                            {:else}
                                <span
                                    class="text-sm font-bold text-white uppercase"
                                >
                                    {previewNode.title.slice(0, 2)}
                                </span>
                            {/if}
                        </div>
                        <div class="min-w-0">
                            <div
                                class="text-xs font-semibold text-white truncate"
                            >
                                {previewNode.title}
                            </div>
                            <div class="text-[10.5px] text-white/50 truncate">
                                {dashboard.nodeModal.url || "https://"}
                            </div>
                        </div>
                    </div>

                    <label class="block space-y-1.5">
                        <span
                            class="text-xs font-medium text-white/70 flex items-center justify-between"
                        >
                            <span>Website URL</span>
                            {#if isFetchingMeta}
                                <Loader2
                                    class="size-3.5 text-primary animate-spin"
                                />
                            {/if}
                        </span>
                        <input
                            type="url"
                            required
                            bind:value={dashboard.nodeModal.url}
                            oninput={handleUrlInput}
                            placeholder="https://github.com"
                            class="w-full ios-input px-3 py-2 text-sm text-white placeholder:text-white/35"
                        />
                    </label>
                {/if}

                <label class="block space-y-1.5">
                    <span class="text-xs font-medium text-white/70 block">
                        Title
                    </span>
                    <input
                        type="text"
                        required
                        bind:value={dashboard.nodeModal.title}
                        oninput={() => (userManuallyEditedTitle = true)}
                        placeholder="e.g. GitHub"
                        class="w-full ios-input px-3 py-2 text-sm text-white placeholder:text-white/35"
                    />
                </label>

                {#if dashboard.nodeModal.node_type === "action"}
                    {@render actionColorPicker()}

                    {@render actionOpenInNewTabToggle()}

                    <div
                        class="ios-nested-surface px-3 py-2 rounded-xl flex flex-wrap items-center justify-between gap-2"
                    >
                        <label
                            class="flex items-center gap-2 text-xs text-white/85 cursor-pointer"
                        >
                            <input
                                type="checkbox"
                                bind:checked={
                                    dashboard.nodeModal.settings.healthCheck
                                }
                                class="accent-[#30D158] rounded"
                            />
                            <Activity class="size-3.5 text-[#30D158]" />
                            <span>Monitor Live Status</span>
                        </label>

                        {#if dashboard.nodeModal.settings.healthCheck}
                            <label
                                class="flex items-center gap-1.5 text-[11px] text-white/60 cursor-pointer"
                            >
                                <input
                                    type="checkbox"
                                    bind:checked={
                                        dashboard.nodeModal.settings
                                            .healthIgnoreTLS
                                    }
                                    class="accent-primary rounded"
                                />
                                <span>Ignore TLS</span>
                            </label>
                        {/if}
                    </div>

                    <div class="space-y-1.5">
                        <span class="text-xs font-medium text-white/70 block">
                            Custom Squircle Artwork (optional, max 100 KB)
                        </span>
                        <input
                            type="file"
                            accept="image/*"
                            onchange={handleFileChange}
                            class="w-full text-xs text-white/70 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-white/14 file:text-white hover:file:bg-white/20 file:cursor-pointer"
                        />
                        {#if dashboard.nodeModal.icon}
                            <div
                                class="flex items-center justify-between gap-2 ios-nested-surface p-2.5 mt-1"
                            >
                                <div class="flex items-center gap-2">
                                    <img
                                        src={dashboard.nodeModal.icon}
                                        alt="Custom preview"
                                        class="w-8 h-8 object-cover rounded-[9px]"
                                    />
                                    <span class="text-xs text-white/75">
                                        Custom artwork active
                                    </span>
                                </div>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onclick={() =>
                                        (dashboard.nodeModal.icon = null)}
                                >
                                    Reset
                                </Button>
                            </div>
                        {/if}
                    </div>
                {/if}

                {#if formError}
                    <p
                        class="text-xs bg-destructive/15 border border-destructive/40 text-destructive rounded-xl p-2.5"
                    >
                        {formError}
                    </p>
                {/if}

                <div
                    class="flex justify-end gap-2 pt-3 border-t border-white/10"
                >
                    <Button variant="ghost" onclick={handleClose}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="default">
                        {dashboard.nodeModal.mode === "create"
                            ? "Add"
                            : "Save Changes"}
                    </Button>
                </div>
            </form>
        {/if}
    </div>
{/if}
