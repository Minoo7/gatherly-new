'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Upload, Link as LinkIcon, FileText, ImageIcon, Mic } from 'lucide-react';

export function AddContentForm() {
    const [content, setContent] = useState('');
    const [typeHint, setTypeHint] = useState<string>();
    const [file, setFile] = useState<File | null>(null);
    const queryClient = useQueryClient();

    const addContent = useMutation({
        mutationFn: async (data: { content?: string; file?: File; typeHint?: string }) => {
            const formData = new FormData();
            if (data.content) formData.append('content', data.content);
            if (data.file) formData.append('file', data.file);
            if (data.typeHint) formData.append('typeHint', data.typeHint);

            const res = await fetch('/api/content', {
                method: 'POST',
                body: formData,
            });

            const json = await res.json();

            if (!res.ok) {
                // Create error with details from response
                const error: any = new Error(json.error || 'Failed to add content');
                error.details = json.details;
                error.type = json.type;
                throw error;
            }

            return json;
        },
        onSuccess: () => {
            toast.success('Content added! Processing in background...');
            setContent('');
            setFile(null);
            setTypeHint(undefined);
            queryClient.invalidateQueries({ queryKey: ['content'] });
        },
        onError: (error: any) => {
            // Show detailed error message
            if (error.type === 'configuration_error') {
                toast.error(error.message, {
                    description: error.details,
                    duration: 10000, // Show longer for config errors
                });
            } else {
                toast.error('Failed to add content', {
                    description: error.details || error.message,
                });
            }
        },
    });

    return (
        <div className="space-y-4 p-6 border rounded-lg bg-card">
            <div className="flex items-center gap-2 mb-4">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                <h3 className="font-semibold">Add Content</h3>
            </div>

            {/* Text/URL Input */}
            <div>
                <Textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Paste a link, text, idea, or task..."
                    className="min-h-[120px] font-mono text-sm"
                />
            </div>

            {/* File Upload */}
            <div className="flex gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => document.getElementById('image-upload')?.click()}
                >
                    <ImageIcon className="w-4 h-4 mr-2" />
                    Image
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => document.getElementById('audio-upload')?.click()}
                >
                    <Mic className="w-4 h-4 mr-2" />
                    Audio
                </Button>
                <input
                    id="image-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                            setFile(file);
                            toast.success(`Image selected: ${file.name}`);
                        }
                    }}
                />
                <input
                    id="audio-upload"
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                            setFile(file);
                            toast.success(`Audio selected: ${file.name}`);
                        }
                    }}
                />
            </div>

            {file && (
                <div className="flex items-center gap-2 p-2 bg-muted rounded">
                    <FileText className="w-4 h-4" />
                    <span className="text-sm">{file.name}</span>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFile(null)}
                    >
                        Remove
                    </Button>
                </div>
            )}

            {/* Type Hint (Optional) */}
            {(content || file) && (
                <Select value={typeHint} onValueChange={setTypeHint}>
                    <SelectTrigger>
                        <SelectValue placeholder="What type of content is this? (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="link">Link/Article</SelectItem>
                        <SelectItem value="video">Video</SelectItem>
                        <SelectItem value="idea">Project Idea</SelectItem>
                        <SelectItem value="task">Task/Todo</SelectItem>
                        <SelectItem value="recipe">Recipe</SelectItem>
                        <SelectItem value="note">Note</SelectItem>
                        <SelectItem value="article">Article</SelectItem>
                    </SelectContent>
                </Select>
            )}

            {/* Submit Button */}
            <Button
                onClick={() => addContent.mutate({ content, file: file || undefined, typeHint })}
                disabled={(!content && !file) || addContent.isPending}
                className="w-full"
                size="lg"
            >
                {addContent.isPending ? (
                    <>Processing...</>
                ) : (
                    <>
                        <Upload className="w-4 h-4 mr-2" />
                        Add to Gatherly
                    </>
                )}
            </Button>
        </div>
    );
}
