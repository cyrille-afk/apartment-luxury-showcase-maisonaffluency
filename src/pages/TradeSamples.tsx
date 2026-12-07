import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect, useRef } from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "@/lib/router-compat";
import { useAuth } from "@/hooks/useAuth";
import { useRealtimeTables } from "@/contexts/RealtimeMultiplexerContext";
import { supabase } from "@/integrations/supabase/client";
import { Package, Plus, Clock, Truck, CheckCircle, RotateCcw, X, ImagePlus, FileDown } from "lucide-react";
import SectionHero from "@/components/trade/SectionHero";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { resolveSampleProductId } from "@/lib/sampleRequestProduct";

interface SampleRequest {
  id: string;
  product_name: string;
  brand_name: string;
  client_name: string;
  project_name: string;
  shipping_address: string;
  shipping_city: string;
  shipping_country: string;
  return_by: string | null;
  notes: string | null;
  status: string;
  admin_notes: string | null;
  tracking_number: string | null;
  image_url: string | null;
  tearsheet_url: string | null;
  created_at: string;
  updated_at: string;
}

const statusConfig: Record<string, { label: string; icon: typeof Clock; color: string }> = {
  requested: { label: "Requested", icon: Clock, color: "text-amber-600 bg-amber-50 border-amber-200" },
  approved: { label: "Approved", icon: CheckCircle, color: "text-blue-600 bg-blue-50 border-blue-200" },
  shipped: { label: "Shipped", icon: Truck, color: "text-indigo-600 bg-indigo-50 border-indigo-200" },
  delivered: { label: "Delivered", icon: Package, color: "text-green-600 bg-green-50 border-green-200" },
  returned: { label: "Returned", icon: RotateCcw, color: "text-muted-foreground bg-muted border-border" },
  cancelled: { label: "Cancelled", icon: X, color: "text-destructive bg-destructive/10 border-destructive/20" },
};

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const TradeSamples = () => {
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [requests, setRequests] = useState<SampleRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [productName, setProductName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [clientName, setClientName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Singapore");
  const [returnBy, setReturnBy] = useState<Date | undefined>();
  const [notes, setNotes] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [tearsheetUrl, setTearsheetUrl] = useState<string | null>(null);
  const [productId, setProductId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pre-fill from URL params (e.g. from curator picks "Request Sample" button)
  useEffect(() => {
    const product = searchParams.get("product");
    const brand = searchParams.get("brand");
    const image = searchParams.get("image");
    const tearsheet = searchParams.get("tearsheet");
    const pid = searchParams.get("productId");
    if (product || brand) {
      if (product) setProductName(product);
      if (brand) setBrandName(brand);
      if (image) setImagePreview(image);
      if (tearsheet) setTearsheetUrl(tearsheet);
      if (pid) setProductId(pid);
      setShowForm(true);
      // Clean URL params after reading
      setSearchParams({}, { replace: true });
    }
  }, []);

  const fetchRequests = async () => {
    const { data } = await supabase
      .from("trade_sample_requests")
      .select("*")
      .order("created_at", { ascending: false });
    setRequests((data as unknown as SampleRequest[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useRealtimeTables(
    "trade_sample_requests",
    (event) => {
      const row = (event.new ?? event.old) as { user_id?: string } | null;
      if (row?.user_id && row.user_id !== user?.id) return;
      fetchRequests();
    },
    !!user,
  );

  const resetForm = () => {
    setProductName(""); setBrandName(""); setClientName(""); setProjectName("");
    setAddress(""); setCity(""); setCountry("Singapore"); setReturnBy(undefined); setNotes("");
    setImageFile(null); setImagePreview(null); setTearsheetUrl(null); setProductId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !productName.trim() || !brandName.trim()) return;
    setSubmitting(true);

    try {
    const linkedProductId = await resolveSampleProductId(productId, async id => {
      const { data: direct, error: directError } = await supabase.from("trade_products").select("id").eq("id", id).maybeSingle();
      if (directError) throw directError;
      if (direct) return direct.id;
      const { data: linked, error: linkedError } = await supabase.from("trade_products").select("id").eq("source_pick_id", id).maybeSingle();
      if (linkedError) throw linkedError;
      return linked?.id ?? null;
    });

    let imageUrl: string | null = null;

    // Upload image if a file was selected, otherwise use pre-filled URL
    if (imageFile) {
      const ext = imageFile.name.split(".").pop() || "jpg";
      const path = `samples/${user.id}/${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("assets")
        .upload(path, imageFile, { contentType: imageFile.type });
      if (uploadErr) {
        toast.error(frenchCopy("Failed to upload image"));
        setSubmitting(false);
        return;
      }
      const { data: urlData } = supabase.storage.from("assets").getPublicUrl(path);
      imageUrl = urlData.publicUrl;
    } else if (imagePreview && !imageFile) {
      // Pre-filled image URL from curator picks
      imageUrl = imagePreview;
    }

    const { data: inserted, error } = await supabase.from("trade_sample_requests").insert({
      user_id: user.id,
      product_id: linkedProductId,
      product_name: productName.trim(),
      brand_name: brandName.trim(),
      client_name: clientName.trim(),
      project_name: projectName.trim(),
      shipping_address: address.trim(),
      shipping_city: city.trim(),
      shipping_country: country.trim(),
      return_by: returnBy ? format(returnBy, "yyyy-MM-dd") : null,
      notes: notes.trim() || null,
      image_url: imageUrl,
      tearsheet_url: tearsheetUrl,
    } as any).select("id").single();

    if (error) {
      setSubmitting(false);
      toast.error(frenchCopy("Failed to submit request"));
      return;
    }
    // Await delivery acknowledgement before clearing the saved form.
    if (inserted?.id) {
      const { data: notification, error: notificationError } = await supabase.functions.invoke("notify-sample-request", {
        body: { requestId: inserted.id },
      });
      if (notificationError || notification?.success !== true) {
        toast.warning(frenchCopy("Sample request saved. The email notification is delayed; your request remains in Sample Requests."));
      } else {
        toast.success(frenchCopy("Sample request submitted"));
      }
    }
    resetForm();
    setShowForm(false);
    await fetchRequests();
    } catch {
      toast.error(frenchCopy("Unable to submit your sample request. Your details are kept; please try again."));
    } finally {
    setSubmitting(false);
    }
  };

  const activeRequests = requests.filter(r => !["returned", "cancelled"].includes(r.status));
  const pastRequests = requests.filter(r => ["returned", "cancelled"].includes(r.status));

  return (
    <>
      <Helmet><title>Samples — Trade Portal — Maison Affluency</title></Helmet>
      <div className="max-w-3xl">
        <SectionHero
          section="samples"
          title={frenchCopy("Sample Requests")}
          subtitle="Request product samples for your projects"
        >
          <Button
            onClick={() => setShowForm(!showForm)}
            variant={showForm ? "outline" : "default"}
            size="sm"
            className="gap-1.5"
          >
            {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showForm ? frenchCopy("Cancel") : frenchCopy("New Request")}
          </Button>
        </SectionHero>

        {/* New Request Form */}
        {showForm && (
          <form onSubmit={handleSubmit} className="border border-border rounded-lg p-5 md:p-6 mb-8 space-y-4">
            <h2 className="font-display text-base text-foreground mb-1"><FrenchText text={"New Sample Request"} /></h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="font-body text-xs"><FrenchText text={"Product Name *"} /></Label>
                <Input value={productName} onChange={e => setProductName(e.target.value)} required placeholder={frenchCopy("e.g. Alchemy Side Table")} />
              </div>
              <div className="space-y-1.5">
                <Label className="font-body text-xs"><FrenchText text={"Brand *"} /></Label>
                <Input value={brandName} onChange={e => setBrandName(e.target.value)} required placeholder={frenchCopy("e.g. Elan Atelier")} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="font-body text-xs"><FrenchText text={"Client Name"} /></Label>
                <Input value={clientName} onChange={e => setClientName(e.target.value)} placeholder={frenchCopy("End client or firm name")} />
              </div>
              <div className="space-y-1.5">
                <Label className="font-body text-xs"><FrenchText text={"Project Name"} /></Label>
                <Input value={projectName} onChange={e => setProjectName(e.target.value)} placeholder={frenchCopy("e.g. Sentosa Cove Villa")} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="font-body text-xs"><FrenchText text={"Shipping Address"} /></Label>
              <Input value={address} onChange={e => setAddress(e.target.value)} placeholder={frenchCopy("Street address")} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="font-body text-xs"><FrenchText text={"City"} /></Label>
                <Input value={city} onChange={e => setCity(e.target.value)} placeholder={frenchCopy("Singapore")} />
              </div>
              <div className="space-y-1.5">
                <Label className="font-body text-xs"><FrenchText text={"Country"} /></Label>
                <Input value={country} onChange={e => setCountry(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="font-body text-xs"><FrenchText text={"Return By"} /></Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full md:w-[240px] justify-start text-left font-normal font-body text-sm", !returnBy && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {returnBy ? format(returnBy, "PPP") : frenchCopy("Select return date")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={returnBy}
                    onSelect={setReturnBy}
                    disabled={(d) => d < new Date()}
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-1.5">
              <Label className="font-body text-xs"><FrenchText text={"Reference Photo"} /></Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    if (file.size > 10 * 1024 * 1024) {
                      toast.error(frenchCopy("Image must be under 10 MB"));
                      return;
                    }
                    setImageFile(file);
                    setImagePreview(URL.createObjectURL(file));
                  }
                }}
              />
              {imagePreview ? (
                <div className="relative w-32 h-32 rounded-lg overflow-hidden border border-border">
                  <img src={imagePreview} alt={frenchCopy("Preview")} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => { setImageFile(null); setImagePreview(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                    className="absolute top-1 right-1 p-0.5 rounded-full bg-foreground/70 text-background hover:bg-foreground transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-3 border border-dashed border-border rounded-lg text-muted-foreground hover:border-foreground/30 hover:text-foreground transition-colors font-body text-xs"
                >
                  <ImagePlus className="h-4 w-4" />
                  <FrenchText text={"Attach a photo"} /></button>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="font-body text-xs"><FrenchText text={"Notes"} /></Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder={frenchCopy("Finish, colour, size preferences or special instructions")} rows={3} />
            </div>

            {tearsheetUrl && (
              <div className="flex items-center gap-2 px-3 py-2 border border-border rounded-md bg-muted/30">
                <FileDown className="h-3.5 w-3.5 text-[hsl(var(--gold))] shrink-0" />
                <span className="font-body text-xs text-foreground truncate flex-1"><FrenchText text={"Spec sheet attached"} /></span>
                <button type="button" onClick={() => setTearsheetUrl(null)} className="text-muted-foreground hover:text-foreground transition-colors">
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            <Button type="submit" disabled={submitting || !productName.trim() || !brandName.trim()} className="w-full md:w-auto">
              {submitting ? frenchCopy("Submitting…") : frenchCopy("Submit Request")}
            </Button>
          </form>
        )}

        {/* Active Requests */}
        {loading ? (
          <div className="border border-border rounded-lg divide-y divide-border">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="p-4 animate-pulse">
                <div className="h-4 bg-muted rounded w-1/3 mb-2" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : requests.length === 0 && !showForm ? (
          <div className="border border-dashed border-border rounded-lg p-10 text-center">
            <Package className="h-8 w-8 text-muted-foreground/40 mx-auto mb-3" />
            <p className="font-body text-sm text-muted-foreground mb-4"><FrenchText text={"No sample requests yet"} /></p>
            <Button onClick={() => setShowForm(true)} variant="outline" size="sm" className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> <FrenchText text={" Request a Sample"} /></Button>
          </div>
        ) : (
          <>
            {activeRequests.length > 0 && (
              <div className="mb-8">
                <h2 className="font-display text-base text-foreground mb-3 flex items-center gap-2">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  <FrenchText text={"Active ("} />{activeRequests.length})
                </h2>
                <div className="border border-border rounded-lg divide-y divide-border">
                  {activeRequests.map(req => <SampleRow key={req.id} request={req} />)}
                </div>
              </div>
            )}

            {pastRequests.length > 0 && (
              <div>
                <h2 className="font-display text-base text-foreground mb-3 text-muted-foreground">
                  <FrenchText text={"Past Requests ("} />{pastRequests.length})
                </h2>
                <div className="border border-border rounded-lg divide-y divide-border opacity-70">
                  {pastRequests.map(req => <SampleRow key={req.id} request={req} />)}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
};

function SampleRow({ request: req }: { request: SampleRequest }) {
  const frenchCopy = useFrenchCopy();
  const cfg = statusConfig[req.status] || statusConfig.requested;
  const StatusIcon = cfg.icon;

  return (
    <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
      {req.image_url && (
        <img src={req.image_url} alt={req.product_name} className="w-10 h-10 rounded object-cover border border-border shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <p className="font-body text-sm text-foreground truncate">{req.product_name}</p>
        <p className="font-body text-[10px] text-muted-foreground">
          {req.brand_name}
          {req.client_name && ` · ${req.client_name}`}
          {req.project_name && ` · ${req.project_name}`}
        </p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        {req.tearsheet_url && (
          <a href={req.tearsheet_url} target="_blank" rel="noopener noreferrer" title={frenchCopy("View spec sheet")} className="text-[hsl(var(--gold))] hover:text-foreground transition-colors">
            <FileDown className="h-3.5 w-3.5" />
          </a>
        )}
        {req.return_by && (
          <span className="font-body text-[10px] text-muted-foreground">
            <FrenchText text={"Return by "} />{formatDate(req.return_by)}
          </span>
        )}
        <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium", cfg.color)}>
          <StatusIcon className="h-3 w-3" />
          {cfg.label}
        </span>
        <span className="font-body text-[10px] text-muted-foreground">
          {formatDate(req.created_at)}
        </span>
      </div>
      {req.tracking_number && (
        <p className="font-body text-[10px] text-muted-foreground"><FrenchText text={"Tracking: "} />{req.tracking_number}</p>
      )}
    </div>
  );
}

export default TradeSamples;
