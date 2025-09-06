import { useState, useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import QRCodeLib from "qrcode";
import type { QrCode } from "@shared/schema";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  MoreHorizontal, 
  Edit, 
  Download, 
  Trash2, 
  ExternalLink,
  Copy 
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface QRCodeTableProps {
  qrCodes: QrCode[];
  isLoading?: boolean;
}

const QRCodePreview = ({ qrCode }: { qrCode: QrCode }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      const shortUrl = `${window.location.origin}/qr/${qrCode.shortCode}`;
      
      // Use higher error correction level when logo is present
      const errorCorrectionLevel = qrCode.logo ? 'H' : 'M';
      
      QRCodeLib.toCanvas(canvasRef.current, shortUrl, {
        width: 48,
        margin: 1,
        color: {
          dark: qrCode.foregroundColor || '#000000',
          light: qrCode.backgroundColor || '#FFFFFF',
        },
        errorCorrectionLevel
      }).then(() => {
        // Add logo to preview if present
        if (qrCode.logo && canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) {
            const img = new Image();
            img.onload = () => {
              const logoSize = canvasRef.current!.width * 0.15; // Smaller logo for preview (15%)
              const x = (canvasRef.current!.width - logoSize) / 2;
              const y = (canvasRef.current!.height - logoSize) / 2;
              
              // Draw white background circle for logo
              ctx.fillStyle = qrCode.backgroundColor || '#FFFFFF';
              ctx.beginPath();
              ctx.arc(canvasRef.current!.width / 2, canvasRef.current!.height / 2, logoSize / 2 + 2, 0, 2 * Math.PI);
              ctx.fill();
              
              // Draw logo with rounded corners
              ctx.save();
              ctx.beginPath();
              ctx.arc(canvasRef.current!.width / 2, canvasRef.current!.height / 2, logoSize / 2, 0, 2 * Math.PI);
              ctx.clip();
              ctx.drawImage(img, x, y, logoSize, logoSize);
              ctx.restore();
            };
            img.crossOrigin = 'anonymous';
            img.src = qrCode.logo;
          }
        }
      }).catch(() => {
        // Fallback: simple placeholder if QR generation fails
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#f0f0f0';
          ctx.fillRect(0, 0, 48, 48);
          ctx.fillStyle = '#666';
          ctx.font = '8px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('QR', 24, 28);
        }
      });
    }
  }, [qrCode]);

  return <canvas ref={canvasRef} className="w-12 h-12 border border-border rounded" />;
};

export function QRCodeTable({ qrCodes, isLoading }: QRCodeTableProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/qr-codes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/qr-codes"] });
      toast({
        title: "Success",
        description: "QR code deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete QR code",
        variant: "destructive",
      });
    },
  });

  const copyShortUrl = (shortCode: string) => {
    const url = `${window.location.origin}/qr/${shortCode}`;
    navigator.clipboard.writeText(url);
    toast({
      title: "Copied!",
      description: "Short URL copied to clipboard",
    });
  };

  const downloadQR = async (qrCode: QrCode) => {
    try {
      const canvas = document.createElement('canvas');
      const shortUrl = `${window.location.origin}/qr/${qrCode.shortCode}`;
      
      // Use higher error correction level when logo is present to ensure scanability
      const errorCorrectionLevel = qrCode.logo ? 'H' : 'M';
      
      // Generate QR code with proper styling
      await QRCodeLib.toCanvas(canvas, shortUrl, {
        width: 300,
        margin: 2,
        color: {
          dark: qrCode.foregroundColor || '#000000',
          light: qrCode.backgroundColor || '#FFFFFF',
        },
        errorCorrectionLevel
      });

      // If there's a logo, add it to the center
      if (qrCode.logo) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const img = new Image();
          img.onload = () => {
            // Use smaller logo size (15% instead of 20%) to preserve scanability
            const logoSize = canvas.width * 0.15;
            const x = (canvas.width - logoSize) / 2;
            const y = (canvas.height - logoSize) / 2;
            
            // Draw circular background for logo (better for scanability)
            ctx.fillStyle = qrCode.backgroundColor || '#FFFFFF';
            ctx.beginPath();
            ctx.arc(canvas.width / 2, canvas.height / 2, logoSize / 2 + 4, 0, 2 * Math.PI);
            ctx.fill();
            
            // Draw logo with circular clipping for better integration
            ctx.save();
            ctx.beginPath();
            ctx.arc(canvas.width / 2, canvas.height / 2, logoSize / 2, 0, 2 * Math.PI);
            ctx.clip();
            ctx.drawImage(img, x, y, logoSize, logoSize);
            ctx.restore();
            
            // Download after logo is added
            downloadCanvasAsImage(canvas, qrCode.name);
          };
          img.onerror = () => {
            // If logo fails to load, download without logo
            downloadCanvasAsImage(canvas, qrCode.name);
          };
          img.crossOrigin = 'anonymous';
          img.src = qrCode.logo;
        }
      } else {
        // Download without logo
        downloadCanvasAsImage(canvas, qrCode.name);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate QR code",
        variant: "destructive",
      });
    }
  };

  const downloadCanvasAsImage = (canvas: HTMLCanvasElement, name: string) => {
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${name}-qr.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-16 bg-muted rounded-lg loading-skeleton" />
        ))}
      </div>
    );
  }

  if (qrCodes.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No QR codes yet. Create your first one!</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead data-testid="header-qr-code">QR Code</TableHead>
            <TableHead data-testid="header-name">Name</TableHead>
            <TableHead data-testid="header-scans">Scans</TableHead>
            <TableHead data-testid="header-status">Status</TableHead>
            <TableHead data-testid="header-created">Created</TableHead>
            <TableHead data-testid="header-actions">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {qrCodes.map((qrCode) => (
            <TableRow key={qrCode.id} className="hover:bg-accent/50">
              <TableCell>
                <QRCodePreview qrCode={qrCode} />
              </TableCell>
              <TableCell>
                <div>
                  <p className="font-medium text-foreground" data-testid={`qr-name-${qrCode.id}`}>
                    {qrCode.name}
                  </p>
                  <p className="text-sm text-muted-foreground truncate max-w-xs">
                    {qrCode.destinationUrl}
                  </p>
                  {qrCode.category && (
                    <Badge variant="secondary" className="mt-1 text-xs">
                      {qrCode.category}
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <span className="font-medium" data-testid={`scan-count-${qrCode.id}`}>
                  {qrCode.scanCount.toLocaleString()}
                </span>
              </TableCell>
              <TableCell>
                <Badge variant={qrCode.isActive ? "default" : "secondary"}>
                  {qrCode.isActive ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell>
                <span className="text-muted-foreground">
                  {formatDistanceToNow(new Date(qrCode.createdAt), { addSuffix: true })}
                </span>
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="icon"
                      data-testid={`actions-${qrCode.id}`}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => copyShortUrl(qrCode.shortCode)}>
                      <Copy className="w-4 h-4 mr-2" />
                      Copy Short URL
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => window.open(qrCode.destinationUrl, '_blank')}>
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Visit URL
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Edit className="w-4 h-4 mr-2" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => downloadQR(qrCode)}>
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => deleteMutation.mutate(qrCode.id)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
