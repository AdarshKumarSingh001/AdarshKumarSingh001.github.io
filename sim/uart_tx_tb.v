// ============================================================
// Self-Checking Loopback Verification TB — UART TX (8N1)
// Simulate: iverilog -o uart.out uart_tx_rtl.v uart_tx_tb.v && vvp uart.out
// View VCD: gtkwave uart_tx.vcd
// ============================================================
`timescale 1ns/1ps

module uart_tx_tb;
    localparam CLK_FREQ = 50_000_000;
    localparam BAUD     = 115_200;
    localparam BAUD_DIV = CLK_FREQ / BAUD;

    reg        clk = 0, rst_n = 0, send = 0;
    reg  [7:0] data_in = 8'h00;
    wire       tx, busy;

    reg  [7:0] rx_shift;
    integer    i, pass_cnt = 0, fail_cnt = 0;

    uart_tx #(.CLK_FREQ(CLK_FREQ), .BAUD(BAUD)) dut (
        .clk(clk), .rst_n(rst_n), .send(send),
        .data_in(data_in), .tx(tx), .busy(busy)
    );

    always #10 clk = ~clk; // 50 MHz

    task send_and_check(input [7:0] byte_to_send);
        begin
            data_in = byte_to_send;
            @(posedge clk); send = 1'b1;
            @(posedge clk);
            while (dut.state !== 2'd1) @(posedge clk);
            send = 1'b0;

            if (tx !== 1'b0) begin
                $display("FAIL [START] expected start bit 0, got %b", tx);
                fail_cnt = fail_cnt + 1;
            end

            repeat (BAUD_DIV) @(posedge clk);
            for (i = 0; i < 8; i = i + 1) begin
                rx_shift[i] = tx;
                if (i < 7) repeat (BAUD_DIV) @(posedge clk);
            end

            repeat (BAUD_DIV) @(posedge clk);
            if (tx !== 1'b1) begin
                $display("FAIL [STOP] expected stop bit 1, got %b", tx);
                fail_cnt = fail_cnt + 1;
            end

            if (rx_shift !== byte_to_send) begin
                $display("FAIL [BYTE] sent=0x%02h received=0x%02h", byte_to_send, rx_shift);
                fail_cnt = fail_cnt + 1;
            end else begin
                $display("PASS [8N1 ] sent=0x%02h received=0x%02h (start=0 stop=1)", byte_to_send, rx_shift);
                pass_cnt = pass_cnt + 1;
            end
        end
    endtask

    initial begin
        $dumpfile("uart_tx.vcd");
        $dumpvars(0, uart_tx_tb);

        rst_n = 0; #45; rst_n = 1;
        send_and_check(8'h41); // 'A'
        send_and_check(8'hA5); // alternating bits
        send_and_check(8'hFF); // all ones
        send_and_check(8'h00); // all zeros

        $display("SUMMARY: %0d frames verified, %0d failed (VCD -> uart_tx.vcd)", pass_cnt, fail_cnt);
        if (fail_cnt != 0) $fatal(1, "UART TX verification failed");
        $finish;
    end
endmodule
