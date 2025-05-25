
import { useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import GeminiChat from "@/components/GeminiChat";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Bot, MessageSquare, Zap, Shield } from "lucide-react";

const Assistant = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold text-racing-navy mb-4">
            AI Racing Assistant
          </h1>
          <p className="text-lg text-gray-600">
            Get instant help with racing questions, platform guidance, and technical support from our AI-powered assistant.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Chat Interface */}
          <div className="lg:col-span-2">
            <GeminiChat />
          </div>
          
          {/* Features Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-racing-blue" />
                  What I Can Help With
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <MessageSquare className="h-4 w-4 text-racing-blue mt-1" />
                  <div>
                    <h4 className="font-medium">Racing Questions</h4>
                    <p className="text-sm text-gray-600">Technical racing advice, setup tips, and strategy guidance</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Zap className="h-4 w-4 text-racing-blue mt-1" />
                  <div>
                    <h4 className="font-medium">Platform Support</h4>
                    <p className="text-sm text-gray-600">Help with navigation, features, and account management</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Shield className="h-4 w-4 text-racing-blue mt-1" />
                  <div>
                    <h4 className="font-medium">Career Guidance</h4>
                    <p className="text-sm text-gray-600">Advice on racing careers, networking, and opportunities</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Tips</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• Ask specific questions for better responses</li>
                  <li>• I can help with both technical and career advice</li>
                  <li>• Feel free to ask follow-up questions</li>
                  <li>• I'm here 24/7 to assist you</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      
      <Footer />
    </div>
  );
};

export default Assistant;
